# Performance

How the app measures itself and how to compare a change against the version before it. Measure
before optimising, and put a before/after report in the pull request.

## Record and report

1. **Record.** Settings → Diagnostics → **Start recording**, or `Ctrl+Alt+P`. `Ctrl+Alt+M` marks a
   moment that felt slow. To include startup and login, start with `GRAAL_PERF=1 npm run dev`.
   Captures land in the `perf` folder of the app data directory.
2. **Report.** `npm run perf:report -- --latest` prints a Markdown report. `--list` shows captures,
   and `--baseline <older.jsonl>` adds differences. Start with the headline, then the segments,
   which show the tool that carried the load.
3. **Find the function.** When a stall has no slow timer next to it, the work is not instrumented.
   Record again with the CPU profile option (`GRAAL_PERF_CPU=1`), and the report names the
   functions that ran during each stall.
4. **Repeat with fixed input.** The frames option (`GRAAL_PERF_FRAMES=1`) saves what the server
   sent. `npm run perf:replay -- <capture.frames> --runs 5` feeds it to the real protocol clients
   from a local fake server. Run it before and after a protocol change, the second time with
   `--baseline <first result>`.

`.frames` files contain chat, private messages, accounts and scripts as received. Never commit or
share them.

While reproducing something live, the MCP tool `rc_perf` or
`GET http://127.0.0.1:14850/perf?seconds=60` returns the same report for the last minute. Only the
instance that owns the port answers, so close an installed copy before testing a development build.

## Metric names

| Prefix                                            | Process  | Measures                                                            |
| ------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `net.<rc\|nc\|ls>.chunk`                          | main     | All synchronous work per socket read. Contains the next two rows    |
| `<rc\|nc>.decipher`                               | main     | Unscramble and decompress, per frame                                |
| `<rc\|nc>.pkt.<Type>`                             | main     | Parse and dispatch per game packet, including synchronous listeners |
| `<rc\|nc>.rx.pending`, `.frame.pending`           | main     | Bytes waiting for the rest of a frame or packet                     |
| `ipc.handle.<channel>`                            | main     | Request handler time, including waiting for the server              |
| `ipc.push.<channel>`                              | main     | Events sent to a window                                             |
| `ipc.invoke.<channel>`, `ipc.on.<channel>`        | preload  | Round trip as the renderer sees it; time in event listeners         |
| `longtask`, `input.<event>`, `react.<id>.<phase>` | renderer | Blocks over 50 ms, slow interactions, React commits                 |

## Rules for instrumented code

- `instrumentIpcMain(ipcMain)` runs before any handler is registered. Handlers registered earlier
  are silently left out.
- Hot paths use cached names (`metricNames`, `metricNamesByKey`). Building a metric name per packet
  costs more than most of what is being measured, and switched-off metrics must cost one boolean
  check.
- Per-packet timing ends in a `finally`, because packet handlers return early.
- `shared/perf/metrics.ts` runs in the main process, the preload script, the renderer and plain
  Node. Keep Electron, DOM and Node imports out of it.

## Reading the numbers

- Event-loop lateness never reaches zero: timer granularity on Windows leaves about 5 ms at the
  median. Compare p99, maximum and stalls.
- Event-loop utilisation is unavailable in the app, because Electron drives the main loop itself.
  Replays run in plain Node and have it.
- Development builds render twice under StrictMode, and open DevTools adds load. For absolute
  React times, use a production build made with `GRAAL_PERF_BUILD=1`.
- Replays cover the protocol clients only. Listener, IPC and rendering cost needs a live capture.
