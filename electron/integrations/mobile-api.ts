/**
 * Authenticated HTTP server for the mobile web client.
 *
 * It binds to all interfaces so a phone can reach it over the LAN or Tailscale, unlike the
 * loopback-only MCP API. Every `/api/*` route requires the bearer token. The static page is
 * served without it because it holds no secrets: the token arrives in `?token=` once and is
 * then stored on the device. Clients poll (`sinceId`) instead of holding sockets open, which
 * would not survive a phone sleeping or switching networks.
 */

import * as crypto from 'crypto';
import * as http from 'http';
import { sendToMainWindow } from '../app/windows';
import { log } from '../logger';
import { session } from '../session/state';
import { listPlayers } from '../session/players';
import { getChatHistory, getChatSnapshot, getCurrentMessageId } from './chat-history';
import { HttpError, intParam, readJsonBody, sendJson } from './http-util';
import { clampPort, getMobileConfig, setMobileEnabledFlag } from './mobile-config';
import { addPmMessage, getLastPmId, getPmHistory, markPmRead } from './pm-history';
import { connectionStatus, sendChat } from './session-actions';
import INDEX_HTML from './mobile-pwa/index.html?raw';
import SW_JS from './mobile-pwa/sw.js?raw';

/** Accent colour and title of the desktop UI, mirrored by the mobile page. */
export const mobileAppearance = { accent: '#22c55e', title: 'Graal RC' };

const DEFAULT_SNAPSHOT_LIMIT = 100;

const MANIFEST_JSON = JSON.stringify({
  name: 'Graal RC',
  short_name: 'Graal RC',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#1e1e1e',
  theme_color: '#1e1e1e',
  start_url: '/',
  scope: '/',
});

let server: http.Server | null = null;
let runningPort: number | null = null;

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function isAuthorized(req: http.IncomingMessage, url: URL): boolean {
  const { token } = getMobileConfig();
  if (!token) return false;
  const header = req.headers.authorization;
  if (
    typeof header === 'string' &&
    header.startsWith('Bearer ') &&
    safeEqual(header.slice(7), token)
  ) {
    return true;
  }
  // The page bootstraps from `?token=` before it has stored the token.
  const queryToken = url.searchParams.get('token');
  return Boolean(queryToken) && safeEqual(queryToken as string, token);
}

function sendAsset(res: http.ServerResponse, contentType: string, body: string): void {
  res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
  res.end(body);
}

/** Serve the unauthenticated shell; returns false when the request is not for it. */
function serveShell(method: string, pathname: string, res: http.ServerResponse): boolean {
  if (method !== 'GET') return false;
  switch (pathname) {
    case '/':
    case '/index.html':
      sendAsset(res, 'text/html; charset=utf-8', INDEX_HTML);
      return true;
    case '/sw.js':
      sendAsset(res, 'application/javascript; charset=utf-8', SW_JS);
      return true;
    case '/manifest.webmanifest':
      sendAsset(res, 'application/manifest+json; charset=utf-8', MANIFEST_JSON);
      return true;
    case '/health':
      sendJson(res, 200, { ok: true });
      return true;
    default:
      return false;
  }
}

function status() {
  return {
    ...connectionStatus(),
    account: session.current?.account ?? null,
    accent: mobileAppearance.accent,
    appTitle: mobileAppearance.title,
  };
}

function requireConnected(): void {
  if (!connectionStatus().connected) throw new HttpError(503, 'Not connected to server');
}

function currentPlayers() {
  return session.current ? listPlayers(session.current.rc) : [];
}

async function sendPm(playerId: number, message: string): Promise<boolean> {
  if (!session.current) return false;
  try {
    session.current.rc.sendPrivateMessage(playerId, message);
    return true;
  } catch (error) {
    log(`[Mobile] Could not send a PM: ${error}`);
    return false;
  }
}

async function handleApi(
  method: string,
  pathname: string,
  url: URL,
  req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<void> {
  const route = `${method} ${pathname}`;
  const params = url.searchParams;

  switch (route) {
    case 'GET /api/status':
      return sendJson(res, 200, status());

    case 'GET /api/chat/snapshot': {
      const limit = intParam(params, 'limit');
      return sendJson(
        res,
        200,
        getChatSnapshot(limit && limit > 0 ? limit : DEFAULT_SNAPSHOT_LIMIT),
      );
    }

    case 'GET /api/chat':
      return sendJson(
        res,
        200,
        getChatHistory({
          channel: params.get('channel') || undefined,
          limit: intParam(params, 'limit'),
          sinceId: intParam(params, 'sinceId'),
          beforeId: intParam(params, 'beforeId'),
        }),
      );

    case 'POST /api/chat/send': {
      const { message } = await readJsonBody(req);
      if (!message || typeof message !== 'string') throw new HttpError(400, 'message required');
      requireConnected();
      const ok = await sendChat(message);
      return sendJson(res, ok ? 200 : 500, { success: ok, lastId: getCurrentMessageId() });
    }

    case 'GET /api/players': {
      requireConnected();
      const players = currentPlayers();
      return sendJson(res, 200, { players, count: players.length });
    }

    case 'GET /api/pms':
      return sendJson(res, 200, getPmHistory(intParam(params, 'sinceId')));

    // Besides recording the read mark, this clears the desktop's unread badge for the conversation.
    case 'POST /api/pms/read': {
      const { account } = await readJsonBody(req);
      if (typeof account === 'string' && account) {
        markPmRead(account);
        sendToMainWindow('mobile-pm-read', { account });
      }
      return sendJson(res, 200, { success: true });
    }

    case 'POST /api/pm/send': {
      const { playerId, message } = await readJsonBody(req);
      if (typeof playerId !== 'number' || !message || typeof message !== 'string') {
        throw new HttpError(400, 'playerId (number) and message (string) required');
      }
      requireConnected();
      const ok = await sendPm(playerId, message);
      if (ok) {
        const player = currentPlayers().find((p) => p.id === playerId);
        addPmMessage({
          direction: 'out',
          playerId,
          account: player?.account || `player_${playerId}`,
          nickname: player?.nickname || player?.account || `player_${playerId}`,
          message,
        });
      }
      return sendJson(res, ok ? 200 : 500, { success: ok, lastId: getLastPmId() });
    }

    default:
      throw new HttpError(404, 'Not found');
  }
}

async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', `http://localhost:${runningPort ?? 0}`);
  const { pathname } = url;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (serveShell(method, pathname, res)) return;

  if (!pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found' });
  if (!isAuthorized(req, url)) return sendJson(res, 401, { error: 'Unauthorized' });

  try {
    await handleApi(method, pathname, url, req, res);
  } catch (error) {
    if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
    log(`[Mobile] Error handling ${method} ${pathname}: ${error}`);
    sendJson(res, 500, { error: String(error) });
  }
}

export function isMobileServerRunning(): boolean {
  return server !== null;
}

export function getRunningPort(): number | null {
  return runningPort;
}

export function startMobileServer(): Promise<{ started: boolean; error?: string }> {
  return new Promise((resolve) => {
    if (server) {
      resolve({ started: true });
      return;
    }
    const port = clampPort(getMobileConfig().port);

    const srv = http.createServer((req, res) => {
      handleRequest(req, res).catch((error) => {
        log(`[Mobile] Unhandled request error: ${error}`);
        if (!res.headersSent) sendJson(res, 500, { error: 'Internal error' });
      });
    });

    srv.on('error', (error: NodeJS.ErrnoException) => {
      server = null;
      runningPort = null;
      const message =
        error.code === 'EADDRINUSE' ? `Port ${port} is already in use` : String(error);
      log(`[Mobile] Server error: ${message}`);
      resolve({ started: false, error: message });
    });

    srv.listen(port, '0.0.0.0', () => {
      server = srv;
      runningPort = port;
      log(`[Mobile] Server listening on port ${port}`);
      resolve({ started: true });
    });
  });
}

export function stopMobileServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    const closing = server;
    server = null;
    runningPort = null;
    closing.close(() => {
      log('[Mobile] Server stopped');
      resolve();
    });
  });
}

/** Persist the choice and start or stop the server. A start can fail (e.g. port in use). */
export async function setMobileEnabled(
  enabled: boolean,
): Promise<{ enabled: boolean; running: boolean; error?: string }> {
  setMobileEnabledFlag(enabled);
  if (!enabled) {
    await stopMobileServer();
    return { enabled, running: false };
  }
  const { started, error } = await startMobileServer();
  return { enabled, running: started, error };
}

/** Restart on the current persisted port, after a port change while running. */
export async function restartMobileServer(): Promise<{ running: boolean; error?: string }> {
  await stopMobileServer();
  const { started, error } = await startMobileServer();
  return { running: started, error };
}
