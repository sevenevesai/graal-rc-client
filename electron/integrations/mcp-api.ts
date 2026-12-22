/**
 * Loopback HTTP API behind the MCP server: RC chat, server logs, NPC listing and creation, and
 * the performance recorder.
 *
 * Web pages can reach 127.0.0.1, and these routes send RC chat as the logged-in account, so a
 * request is refused (403) when it carries an `Origin` header or a non-loopback `Host`. The MCP
 * server's Node `fetch` sends no `Origin`; a browser always does on a cross-site request, and the
 * `Host` check stops DNS-rebinding pages, whose requests look same-origin.
 */

import * as http from 'http';
import { log } from '../logger';
import {
  addMark,
  getPerfState,
  liveReport,
  setEnabled as setPerfEnabled,
  startRecording as startPerfRecording,
  stopRecording as stopPerfRecording,
} from '../perf/perf-session';
import type { NCClient } from '../protocol/client/nc-client';
import type { RCClient } from '../protocol/client/rc-client';
import { session } from '../session/state';
import { getChatHistory, getCurrentMessageId, type ChatMessage } from './chat-history';
import { HttpError, compilePattern, intParam, readJsonBody, sendJson } from './http-util';
import { listLogs, readLog, searchLogs } from './mcp-log-tools';
import { connectionStatus, sendChat } from './session-actions';

const API_PORT = 14850;
const DEFAULT_CHAT_LIMIT = 50;
const DEFAULT_PERF_SECONDS = 60;
const MAX_PERF_SECONDS = 600;
const DEFAULT_PERF_TOP = 10;
const MAX_PERF_TOP = 50;
const SEND_AND_POLL_INTERVAL_MS = 100;
const DEFAULT_WAIT_SECONDS = 10;
/** Graal reserves this NPC id for the Control-NPC, so new NPCs must not take it. */
const CONTROL_NPC_ID = 10000;
const DEFAULT_NPC_POSITION = 30;

let server: http.Server | null = null;

function isLoopbackRequest(req: http.IncomingMessage): boolean {
  const host = (req.headers.host || '').toLowerCase();
  return (
    req.headers.origin === undefined &&
    (host === `127.0.0.1:${API_PORT}` || host === `localhost:${API_PORT}`)
  );
}

function clamp(value: number | undefined, fallback: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value || fallback));
}

function requireRc(): RCClient {
  if (!connectionStatus().connected) throw new HttpError(503, 'Not connected to server');
  if (!session.current) throw new HttpError(503, 'RC client unavailable');
  return session.current.rc;
}

function requireNc(): NCClient {
  const nc = session.current?.nc;
  if (!nc) throw new HttpError(503, 'NC (NPC-Server) not connected');
  return nc;
}

function requireMessage(body: Record<string, unknown>): string {
  if (!body.message || typeof body.message !== 'string') {
    throw new HttpError(400, 'Message required');
  }
  requireRc();
  return body.message;
}

function controlPerf(body: Record<string, unknown>) {
  let result: unknown = null;
  switch (body.action) {
    case 'enable':
      setPerfEnabled(true);
      break;
    case 'disable':
      setPerfEnabled(false);
      break;
    case 'mark':
      addMark(typeof body.label === 'string' && body.label ? body.label : 'mcp');
      break;
    case 'start':
      startPerfRecording({ frames: Boolean(body.frames), cpuProfile: Boolean(body.cpuProfile) });
      break;
    case 'stop':
      result = stopPerfRecording();
      break;
    default:
      throw new HttpError(400, 'action must be enable, disable, mark, start or stop');
  }
  return { ...getPerfState(), result };
}

async function sendAndPoll(body: Record<string, unknown>) {
  const message = requireMessage(body);
  const waitMessages = typeof body.waitMessages === 'number' ? body.waitMessages : 1;
  const waitSeconds =
    typeof body.waitSeconds === 'number' ? body.waitSeconds : DEFAULT_WAIT_SECONDS;
  const channel = typeof body.channel === 'string' ? body.channel : undefined;
  const filter =
    typeof body.matchPattern === 'string' && body.matchPattern
      ? compilePattern(body.matchPattern)
      : null;

  const beforeId = getCurrentMessageId();
  const beforeTime = Date.now();
  if (!(await sendChat(message))) throw new HttpError(500, 'Failed to send message');

  let collected: ChatMessage[] = [];
  while (Date.now() - beforeTime < waitSeconds * 1000) {
    collected = getChatHistory({ channel, sinceId: beforeId }).messages.filter(
      (m) => m.timestamp.getTime() > beforeTime && (!filter || filter.test(m.message)),
    );
    if (collected.length >= waitMessages) break;
    await new Promise((resolve) => setTimeout(resolve, SEND_AND_POLL_INTERVAL_MS));
  }

  return {
    success: true,
    sentMessageId: beforeId + 1,
    responses: collected,
    responseCount: collected.length,
    timedOut: collected.length < waitMessages,
  };
}

function listNpcs() {
  const nc = requireNc();
  return {
    npcs: nc.getNpcList().map((npc) => ({
      id: npc.getId(),
      name: npc.getName(),
      type: npc.getType(),
      level: npc.getLevel(),
    })),
    nextId: nc.getNextNpcId(),
  };
}

function createNpc(body: Record<string, unknown>) {
  const nc = requireNc();
  const { name, level, x = DEFAULT_NPC_POSITION, y = DEFAULT_NPC_POSITION } = body;
  const type = typeof body.type === 'string' ? body.type : 'OBJECT';
  const scripter = typeof body.scripter === 'string' ? body.scripter : '';
  if (!name || typeof name !== 'string') throw new HttpError(400, 'name is required');
  if (!level || typeof level !== 'string') throw new HttpError(400, 'level is required');
  if (typeof x !== 'number' || typeof y !== 'number') {
    throw new HttpError(400, 'x and y must be numbers');
  }

  const usedIds = new Set(nc.getNpcList().map((npc) => npc.getId()));
  let id = nc.getNextNpcId();
  while (usedIds.has(id) || id === CONTROL_NPC_ID) id++;

  nc.createNpc(name, level, x, y, id, type, scripter);
  return { success: true, id, name, level, type, scripter, x, y };
}

async function handleApi(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', `http://localhost:${API_PORT}`);
  const params = url.searchParams;
  const reply = (body: unknown) => sendJson(res, 200, body);

  switch (`${req.method} ${url.pathname}`) {
    case 'GET /status':
      return reply(connectionStatus());

    case 'GET /perf': {
      const seconds = clamp(intParam(params, 'seconds'), DEFAULT_PERF_SECONDS, 1, MAX_PERF_SECONDS);
      const top = clamp(intParam(params, 'top'), DEFAULT_PERF_TOP, 1, MAX_PERF_TOP);
      return reply({ ...getPerfState(), report: liveReport(seconds, top) });
    }
    case 'POST /perf/control':
      return reply(controlPerf(await readJsonBody(req)));

    case 'GET /chat':
      return reply(
        getChatHistory({
          channel: params.get('channel') || undefined,
          limit: intParam(params, 'limit') ?? DEFAULT_CHAT_LIMIT,
          sinceId: intParam(params, 'sinceId'),
          beforeId: intParam(params, 'beforeId'),
          sinceTimestamp: intParam(params, 'since'),
        }),
      );
    case 'POST /chat/send': {
      const message = requireMessage(await readJsonBody(req));
      const success = await sendChat(message);
      return sendJson(res, success ? 200 : 500, { success, messageId: getCurrentMessageId() });
    }
    case 'POST /chat/send-and-poll':
      return reply(await sendAndPoll(await readJsonBody(req)));

    case 'POST /logs/list': {
      const body = await readJsonBody(req);
      return reply(await listLogs(requireRc(), body));
    }
    case 'POST /logs/read': {
      const body = await readJsonBody(req);
      return reply(await readLog(requireRc(), body));
    }
    case 'POST /logs/search': {
      const body = await readJsonBody(req);
      return reply(await searchLogs(requireRc(), body));
    }

    case 'GET /npc/list':
      return reply(listNpcs());
    case 'POST /npc/create':
      return reply(createNpc(await readJsonBody(req)));

    default:
      throw new HttpError(404, 'Not found');
  }
}

function handleRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
  if (!isLoopbackRequest(req)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  handleApi(req, res).catch((error) => {
    if (error instanceof HttpError) {
      sendJson(res, error.status, { error: error.message });
      return;
    }
    log(`[MCP-API] Error handling ${req.method} ${req.url}: ${error}`);
    sendJson(res, 500, { error: String(error) });
  });
}

/** Resolves even when the server cannot start: the app works without it. */
export function startApiServer(): Promise<void> {
  return new Promise((resolve) => {
    if (server) {
      resolve();
      return;
    }
    server = http.createServer(handleRequest);

    server.on('error', (error: NodeJS.ErrnoException) => {
      const inUse = error.code === 'EADDRINUSE';
      log(`[MCP-API] ${inUse ? `Port ${API_PORT} is in use by another instance` : error}`);
      resolve();
    });

    server.listen(API_PORT, '127.0.0.1', () => {
      log(`[MCP-API] Server listening on http://127.0.0.1:${API_PORT}`);
      resolve();
    });
  });
}

export function stopApiServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    server.close(() => {
      server = null;
      log('[MCP-API] Server stopped');
      resolve();
    });
  });
}
