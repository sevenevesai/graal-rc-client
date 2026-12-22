---
paths:
  - 'electron/**'
  - 'shared/**'
---

# Main process

- `instrumentIpcMain` in `electron/main.ts` stays above `registerIpc`; handlers registered earlier
  are missing from performance captures.
- `electron/protocol/` imports nothing from Electron, and from the app only the logger and the
  metrics. Replays and tests run it in plain Node.
- Clear `session.current` before calling `disconnect()` on a client. Its disconnect event otherwise
  looks like a dropped connection and starts a reconnect.
- Names from the server become local paths in backups and sync. `folder-listing.ts` drops names with
  `..` or a separator; keep that check for any new source of names.
- Refused reads arrive as chat or log text, never as a reply packet. A new request type that can be
  refused needs a match in `failRefusedFileRequest` or `rejectScriptRequest`, or it waits out its
  timeout.
- Check folder rights before bulk script requests. Each refused script posts a line in RC chat for
  all staff.
- Keep the concurrency limits and delays in backup, restore and sync. Servers drop clients that ask
  faster.
- Pass server text to programs as arguments or environment variables. On Windows, `cmd.exe` expands
  `%VAR%` before parsing, so values must go through the escaping in the automation service.
- The MCP API answers only loopback requests without an `Origin` header. Removing that check lets
  any web page send chat as the user.
