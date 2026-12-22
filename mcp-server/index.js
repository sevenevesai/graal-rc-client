#!/usr/bin/env node
/**
 * Graal RC MCP Server
 *
 * Chat tools:
 * - rc_status, rc_send_chat, rc_send_and_poll, rc_get_chat
 *
 * Log investigation tools (the app filters before returning, so only hits reach the model):
 * - rc_list_logs: metadata-only enumeration with mtime filter
 * - rc_search_logs: regex scan across recent logs, returns only matches
 * - rc_read_log: targeted file read with tail/head/pattern filters
 *
 * Usage:
 *   Add to Claude Code MCP settings:
 *   {
 *     "mcpServers": {
 *       "graal-rc": {
 *         "command": "node",
 *         "args": ["/path/to/graal-rc/mcp-server/index.js"]
 *       }
 *     }
 *   }
 */

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} = require('@modelcontextprotocol/sdk/types.js');

const API_BASE = 'http://127.0.0.1:14850';

/** Call the app's loopback API; never throws, failures come back as `{ success: false }`. */
async function apiRequest(method, path, body = null) {
  const url = `${API_BASE}${path}`;
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, options);
    const data = await response.json();
    return { success: response.ok, status: response.status, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

const server = new Server(
  {
    name: 'graal-rc',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'rc_status',
        description:
          'Check the connection status of the Graal RC app. Returns whether connected to a server and if NC (script server) is available.',
        inputSchema: {
          type: 'object',
          properties: {},
          required: [],
        },
      },
      {
        name: 'rc_send_chat',
        description:
          "Send a chat message or command to the RC server. Fire and forget - does not wait for responses. Use this for simple commands or messages where you don't need to see the response.",
        inputSchema: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description:
                'The message or command to send. Commands start with / (e.g., "/find playername", "/levels")',
            },
          },
          required: ['message'],
        },
      },
      {
        name: 'rc_send_and_poll',
        description:
          "Send a chat message or command and wait for responses. Use this when you need to see the server's response to a command, or when running tests that echo output to RC chat.",
        inputSchema: {
          type: 'object',
          properties: {
            message: {
              type: 'string',
              description: 'The message or command to send',
            },
            wait_messages: {
              type: 'number',
              description: 'Number of response messages to wait for (default: 1)',
              default: 1,
            },
            wait_seconds: {
              type: 'number',
              description: 'Maximum seconds to wait for responses (default: 10)',
              default: 10,
            },
            channel: {
              type: 'string',
              description:
                'Filter responses to specific channel (e.g., "RC Chat"). If not specified, all channels are included.',
            },
            match_pattern: {
              type: 'string',
              description:
                'Regex pattern to filter responses. Only messages matching this pattern are returned.',
            },
          },
          required: ['message'],
        },
      },
      {
        name: 'rc_get_chat',
        description:
          'Get recent chat history from the RC app. Use this to check test output, debug logs, or see what happened in chat.',
        inputSchema: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Maximum number of messages to return (default: 50)',
              default: 50,
            },
            channel: {
              type: 'string',
              description: 'Filter to specific channel (e.g., "RC Chat")',
            },
            since_seconds: {
              type: 'number',
              description: 'Only return messages from the last N seconds',
            },
          },
          required: [],
        },
      },
      {
        name: 'rc_list_logs',
        description:
          'List server log files with size and modification time. ALWAYS call this FIRST before rc_search_logs or rc_read_log so you can see what files exist and pick the narrowest time window. Pulls zero file content — just metadata. Default window is 72 hours; narrow it aggressively (e.g. 24) when investigating a known recent event. Widen only if the initial listing misses the target.',
        inputSchema: {
          type: 'object',
          properties: {
            folder: {
              type: 'string',
              description:
                'Log folder path (default: "logs/"). Override only if the server uses a non-standard log location.',
              default: 'logs/',
            },
            since_hours: {
              type: 'number',
              description:
                'Only list files modified within the last N hours (default: 72). Use the smallest value that covers the event you are investigating.',
              default: 72,
            },
          },
          required: [],
        },
      },
      {
        name: 'rc_search_logs',
        description:
          'Regex-scan recent log files server-side and return only matching lines with context. The preferred tool for investigating events — the backend does the grep, so only hits (not whole files) enter your context window. Call rc_list_logs FIRST to see sizes. Output is capped at ~80KB total; if the budget is exhausted you will see a "hint" field telling you exactly what to adjust (tighten pattern, lower context_lines, or lower max_matches_per_file). Hard ceiling is ~100KB regardless of max_total_bytes.',
        inputSchema: {
          type: 'object',
          properties: {
            pattern: {
              type: 'string',
              description:
                'Regex pattern to search for (case-insensitive). Examples: "trade.*gold", "banned|kick", "player_name".',
            },
            folder: {
              type: 'string',
              description: 'Log folder (default: "logs/")',
              default: 'logs/',
            },
            since_hours: {
              type: 'number',
              description:
                'Only scan files modified within the last N hours (default: 24). This is the single biggest lever on token cost — keep it tight.',
              default: 24,
            },
            max_files: {
              type: 'number',
              description: 'Maximum number of files to scan, newest first (default: 5)',
              default: 5,
            },
            max_matches_per_file: {
              type: 'number',
              description:
                'Cap returned matches per file (default: 50). Total match count is still reported.',
              default: 50,
            },
            context_lines: {
              type: 'number',
              description:
                'Lines of context before/after each match (default: 2). Higher values eat the output budget fast.',
              default: 2,
            },
            max_total_bytes: {
              type: 'number',
              description:
                'Total output budget across all files (default: 81920 = 80KB, ceiling: 102400 = 100KB). When exhausted, remaining matches/files are skipped and a hint is returned.',
              default: 81920,
            },
          },
          required: ['pattern'],
        },
      },
      {
        name: 'rc_read_log',
        description:
          'Read a specific log file once you have identified it via rc_list_logs or rc_search_logs. ALWAYS pass tail_lines, head_lines, or match_pattern — the tool refuses whole-file reads above max_bytes (default 80KB) and truncates filtered output at the same cap. Hard ceiling is ~100KB due to Claude Code tool-result limits. Prefer rc_search_logs for open-ended investigation; use this only when you need surrounding narrative.',
        inputSchema: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Full path to the log file (e.g., "logs/trade.log")',
            },
            tail_lines: {
              type: 'number',
              description: 'Return only the last N lines. Mutually exclusive with head_lines.',
            },
            head_lines: {
              type: 'number',
              description: 'Return only the first N lines. Mutually exclusive with tail_lines.',
            },
            match_pattern: {
              type: 'string',
              description:
                'Regex (case-insensitive) to filter lines before returning. Applied before tail/head.',
            },
            max_bytes: {
              type: 'number',
              description:
                'Byte cap on returned content (default: 81920 = 80KB, ceiling: 102400 = 100KB). Output is truncated at line boundary if exceeded, with a hint explaining what to narrow.',
              default: 81920,
            },
          },
          required: ['path'],
        },
      },
      {
        name: 'rc_npc_list',
        description:
          "List all known DB NPCs on the connected server. Returns each NPC's id, name, type, and level, plus the next available ID. Requires NC (NPC-Server) connection.",
        inputSchema: {
          type: 'object',
          properties: {},
          required: [],
        },
      },
      {
        name: 'rc_npc_create',
        description:
          'Create a new database NPC on the server. Automatically allocates the next safe unique ID (hard-validated against existing NPCs). Requires NC connection. Type is usually OBJECT or DATABASE. Scripter is optional — set it to the player account name if known. Position defaults to 30,30.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'The NPC name (must be unique)',
            },
            level: {
              type: 'string',
              description: 'The level to place the NPC in (e.g., "onlinestartlocal.nw")',
            },
            type: {
              type: 'string',
              description: 'NPC type: OBJECT, DATABASE, CONTROL, or EVENT (default: OBJECT)',
              default: 'OBJECT',
            },
            scripter: {
              type: 'string',
              description: 'Account name of the scripter (optional)',
            },
            x: {
              type: 'number',
              description: 'X position (default: 30)',
              default: 30,
            },
            y: {
              type: 'number',
              description: 'Y position (default: 30)',
              default: 30,
            },
          },
          required: ['name', 'level'],
        },
      },
      {
        name: 'rc_perf',
        description:
          'Performance diagnostics for the running RC app. action "report" (default) returns a markdown summary of the last N seconds: main-process event-loop load and stalls, per-packet-type handling cost, IPC latency, main->renderer push rates, renderer long tasks, per-process CPU. Metrics must be on: use action "enable" first (or start a recording). Other actions: "disable", "mark" (label the timeline, e.g. before reproducing a slowdown), "start"/"stop" a capture file recording.',
        inputSchema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['report', 'enable', 'disable', 'mark', 'start', 'stop'],
              description: 'What to do (default: report)',
              default: 'report',
            },
            seconds: {
              type: 'number',
              description: 'report: window to summarize, 1-600 (default: 60)',
              default: 60,
            },
            top: {
              type: 'number',
              description: 'report: rows per table (default: 10)',
              default: 10,
            },
            label: {
              type: 'string',
              description: 'mark: label for the timeline mark',
            },
            frames: {
              type: 'boolean',
              description:
                'start: also record decrypted packet frames for offline replay (contains chat/player data)',
              default: false,
            },
            cpuProfile: {
              type: 'boolean',
              description:
                'start: also record a main-process CPU profile so the report can name the functions behind each freeze',
              default: false,
            },
          },
          required: [],
        },
      },
    ],
  };
});

const reply = (text) => ({ content: [{ type: 'text', text }] });
const fail = (text) => ({ content: [{ type: 'text', text }], isError: true });

/** Error result for a failed API call, preferring the app's own error message. */
const apiFailure = (result, fallback) =>
  fail(`Error: ${result.data?.error || result.error || fallback}`);

const formatTime = (timestamp) => new Date(timestamp).toLocaleTimeString();
const toKB = (bytes) => Math.round(bytes / 1024);

const toolHandlers = {
  async rc_status() {
    const result = await apiRequest('GET', '/status');
    if (!result.success) {
      return fail(
        `Error: Could not connect to Graal RC app. Make sure it's running.\n\nDetails: ${result.error || `HTTP ${result.status}`}`,
      );
    }
    const { connected, serverName, ncConnected } = result.data;
    return reply(
      connected
        ? `Connected to: ${serverName}\nNC (Script Server): ${ncConnected ? 'Connected' : 'Not connected'}`
        : 'Not connected to any server',
    );
  },

  async rc_send_chat({ message }) {
    if (!message) return fail('Error: message is required');
    const result = await apiRequest('POST', '/chat/send', { message });
    if (!result.success) return apiFailure(result, 'Failed to send message');
    return reply(`Message sent: "${message}"`);
  },

  async rc_send_and_poll({
    message,
    wait_messages = 1,
    wait_seconds = 10,
    channel,
    match_pattern,
  }) {
    if (!message) return fail('Error: message is required');
    const result = await apiRequest('POST', '/chat/send-and-poll', {
      message,
      waitMessages: wait_messages,
      waitSeconds: wait_seconds,
      channel,
      matchPattern: match_pattern,
    });
    if (!result.success) return apiFailure(result, 'Failed to send message');

    const { responses, responseCount, timedOut } = result.data;
    let text = `Sent: "${message}"\n`;
    text += `Received ${responseCount} response(s)${timedOut ? ' (timed out)' : ''}:\n\n`;
    for (const msg of responses) {
      text += `[${formatTime(msg.timestamp)}] ${msg.source}: ${msg.message}\n`;
    }
    if (responseCount === 0) text += '(No responses received)';
    return reply(text);
  },

  async rc_get_chat({ limit = 50, channel, since_seconds }) {
    let path = `/chat?limit=${limit}`;
    if (channel) path += `&channel=${encodeURIComponent(channel)}`;
    if (since_seconds) path += `&since=${Date.now() - since_seconds * 1000}`;

    const result = await apiRequest('GET', path);
    if (!result.success) return apiFailure(result, 'Failed to get chat history');

    const { messages } = result.data;
    if (messages.length === 0) return reply('No messages found');
    let text = `Chat History (${messages.length} messages):\n\n`;
    for (const msg of messages) {
      const channelTag = msg.channel !== 'RC Chat' ? ` [${msg.channel}]` : '';
      text += `[${formatTime(msg.timestamp)}]${channelTag} ${msg.source}: ${msg.message}\n`;
    }
    return reply(text);
  },

  async rc_list_logs({ folder = 'logs/', since_hours = 72 }) {
    const result = await apiRequest('POST', '/logs/list', { folder, since_hours });
    if (!result.success) return apiFailure(result, 'Failed to list logs');

    const { folder: resolvedFolder, fileCount, totalSizeKB, files } = result.data;
    if (fileCount === 0) {
      return reply(`No log files in ${resolvedFolder} modified in the last ${since_hours}h.`);
    }
    let text = `${resolvedFolder} — ${fileCount} file(s), ${totalSizeKB}KB total, last ${since_hours}h:\n\n`;
    for (const f of files) {
      text += `  ${f.name}  ${f.sizeKB}KB  ${f.ageHours}h ago  (${f.modTimeIso})\n`;
    }
    return reply(text);
  },

  async rc_search_logs({
    pattern,
    folder = 'logs/',
    since_hours = 24,
    max_files = 5,
    max_matches_per_file = 50,
    context_lines = 2,
    max_total_bytes,
  }) {
    if (!pattern) return fail('Error: pattern is required');
    const result = await apiRequest('POST', '/logs/search', {
      pattern,
      folder,
      since_hours,
      max_files,
      max_matches_per_file,
      context_lines,
      max_total_bytes,
    });
    if (!result.success) return apiFailure(result, 'Failed to search logs');

    const {
      folder: resolvedFolder,
      filesInWindow,
      filesScanned,
      filesSkipped,
      totalBytesScanned,
      totalMatches,
      outputBytes,
      budgetBytes,
      budgetExhausted,
      hint,
      results,
    } = result.data;
    let text = `Search "${pattern}" in ${resolvedFolder} (last ${since_hours}h)\n`;
    text += `Scanned ${filesScanned}/${filesInWindow} files, ${toKB(totalBytesScanned)}KB input, `;
    text += `${totalMatches} match(es), ${toKB(outputBytes)}KB/${toKB(budgetBytes)}KB output`;
    if (filesSkipped > 0) text += ` [${filesSkipped} file(s) not scanned]`;
    if (budgetExhausted) text += ' [BUDGET EXHAUSTED]';
    text += '\n';
    if (hint) text += `Hint: ${hint}\n`;
    text += '\n';

    if (totalMatches === 0) return reply(`${text}(no matches)`);

    for (const fileResult of results) {
      if (fileResult.matchCount === 0) continue;
      text += `── ${fileResult.file} (${fileResult.matchCount} match${fileResult.matchCount === 1 ? '' : 'es'}`;
      if (fileResult.truncated) text += `, showing ${fileResult.matches.length}`;
      text += ')\n';
      for (const match of fileResult.matches) {
        for (const line of match.context) text += `  ${line}\n`;
        text += '\n';
      }
    }
    return reply(text);
  },

  async rc_read_log({ path: logPath, tail_lines, head_lines, match_pattern, max_bytes }) {
    if (!logPath) return fail('Error: path is required');
    const result = await apiRequest('POST', '/logs/read', {
      path: logPath,
      tail_lines,
      head_lines,
      match_pattern,
      max_bytes,
    });
    if (!result.success) return apiFailure(result, 'Failed to read log');

    const {
      path: resolvedPath,
      totalLines,
      matchedLines,
      returnedLines,
      sizeBytes,
      returnedBytes,
      truncated,
      hint,
      content,
    } = result.data;
    let text = `${resolvedPath} — file ${toKB(sizeBytes)}KB, ${totalLines} lines`;
    if (matchedLines !== undefined && matchedLines !== totalLines) {
      text += `, ${matchedLines} matched filter`;
    }
    text += `, returning ${returnedLines} lines (${toKB(returnedBytes)}KB)`;
    if (truncated) text += ' [TRUNCATED]';
    text += '\n';
    if (hint) text += `Hint: ${hint}\n`;
    return reply(`${text}\n${content}`);
  },

  async rc_perf(args) {
    const action = args?.action || 'report';
    const result =
      action === 'report'
        ? await apiRequest(
            'GET',
            `/perf?seconds=${encodeURIComponent(args?.seconds ?? 60)}&top=${encodeURIComponent(args?.top ?? 10)}`,
          )
        : await apiRequest('POST', '/perf/control', {
            action,
            label: args?.label,
            frames: args?.frames,
            cpuProfile: args?.cpuProfile,
          });
    if (!result.success) return apiFailure(result, 'perf request failed');

    const { enabled, recording, report, result: actionResult } = result.data;
    let text = `metrics: ${enabled ? 'on' : 'off'}; recording: ${recording ? recording.path : 'no'}\n`;
    if (actionResult) text += `stopped: ${JSON.stringify(actionResult)}\n`;
    if (report) text += `\n${report}`;
    return reply(text);
  },

  async rc_npc_list() {
    const result = await apiRequest('GET', '/npc/list');
    if (!result.success) return apiFailure(result, 'Failed to list NPCs');

    const { npcs, nextId } = result.data;
    if (npcs.length === 0) return reply(`No DB NPCs found. Next available ID: ${nextId}`);

    const byLevel = {};
    for (const npc of npcs) {
      const level = npc.level || '(no level)';
      (byLevel[level] ??= []).push(npc);
    }
    let text = `${npcs.length} DB NPC(s), next available ID: ${nextId}\n\n`;
    for (const [level, levelNpcs] of Object.entries(byLevel)) {
      text += `── ${level} (${levelNpcs.length})\n`;
      for (const npc of levelNpcs) text += `   #${npc.id}  ${npc.name}  [${npc.type}]\n`;
    }
    return reply(text);
  },

  async rc_npc_create({ name, level, type = 'OBJECT', scripter = '', x = 30, y = 30 }) {
    if (!name) return fail('Error: name is required');
    if (!level) return fail('Error: level is required');
    const result = await apiRequest('POST', '/npc/create', { name, level, type, scripter, x, y });
    if (!result.success) return apiFailure(result, 'Failed to create NPC');

    const npc = result.data;
    let text = 'NPC created successfully:\n';
    text += `  Name: ${npc.name}\n`;
    text += `  ID: ${npc.id}\n`;
    text += `  Level: ${npc.level}\n`;
    text += `  Type: ${npc.type}\n`;
    text += `  Position: ${npc.x}, ${npc.y}\n`;
    if (npc.scripter) text += `  Scripter: ${npc.scripter}\n`;
    return reply(text);
  },
};

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const handler = toolHandlers[name];
  if (!handler) return fail(`Unknown tool: ${name}`);
  try {
    return await handler(args ?? {});
  } catch (error) {
    return fail(`Error: ${error.message}`);
  }
});

async function main() {
  await server.connect(new StdioServerTransport());
  console.error('Graal RC MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
