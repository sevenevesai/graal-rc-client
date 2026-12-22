# Graal RC MCP server

Gives AI tools access to a running Graal RC app over the
[Model Context Protocol](https://modelcontextprotocol.io/): staff chat, server logs, the NPC list
and performance data. It is a small stdio process that forwards each tool call to the app's local
API on `http://127.0.0.1:14850`.

## Set up

In the app, open **Settings → Integrations** and choose Claude Code, Gemini CLI or Codex CLI. The
app writes the entry into that tool's configuration.

From a source checkout, run `npm install` in this folder and add the server by hand. Claude Code and
Gemini CLI use JSON:

```json
{
  "mcpServers": {
    "graal-rc": { "command": "node", "args": ["/path/to/graal-rc/mcp-server/index.js"] }
  }
}
```

Codex CLI uses TOML:

```toml
[mcp_servers.graal-rc]
command = "node"
args = ["/path/to/graal-rc/mcp-server/index.js"]
```

## Tools

| Tool               | Does                                                                          |
| ------------------ | ----------------------------------------------------------------------------- |
| `rc_status`        | Reports the connected server and whether scripting is available               |
| `rc_get_chat`      | Reads recent chat, optionally from one channel                                |
| `rc_send_chat`     | Sends a chat message or command                                               |
| `rc_send_and_poll` | Sends a message and waits for replies, optionally only those matching a regex |
| `rc_list_logs`     | Lists log files with size and age                                             |
| `rc_search_logs`   | Searches log files with a regex; the app does the filtering                   |
| `rc_read_log`      | Reads one log file: the start, the end or matching lines                      |
| `rc_npc_list`      | Lists NPCs and the next free id                                               |
| `rc_npc_create`    | Creates an NPC on the live server                                             |
| `rc_perf`          | Controls and reports the app's performance recorder                           |

Each tool describes its parameters to the client. Messages are sent as the logged-in account, and
other staff see them.

Logs can be large. List them first, then search, and read a file only when a search has narrowed it
down.

## When it does not work

- **"Could not connect to Graal RC app"**: the app is not running. When two copies run, only the
  first one serves the API.
- **No replies from `rc_send_and_poll`**: raise `wait_seconds`, and check that `channel` and
  `match_pattern` fit what the server answers.
