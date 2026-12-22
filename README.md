<div align="center">

<img src="docs/images/logo.png" alt="Graal RC logo" width="112">

# Graal RC

**Manage a Graal Online server from one window: scripts, files, players, settings and staff chat.**

An unofficial desktop remote-control client for Windows, macOS and Linux.

[![CI](https://github.com/sevenevesai/graal-rc-client/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sevenevesai/graal-rc-client/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/sevenevesai/graal-rc-client)](LICENSE)

[Features](#features) ·
[Install](#install) ·
[Quick start](#quick-start) ·
[For AI agents](#for-ai-agents) ·
[Documentation](#documentation) ·
[Report a bug](https://github.com/sevenevesai/graal-rc-client/issues/new/choose)

<img src="docs/images/script-editor.webp" alt="An NPC script open in the script editor, with the list of tools beside it" width="860">

</div>

---

Looking after a Graal server means juggling a script editor, a file browser, player accounts, server
flags and the staff chat, all against a live server where a saved mistake takes effect immediately.

Graal RC puts them in one tabbed window. It checks for conflicting edits when you save a script,
keeps snapshots of server settings and player properties as you read and change them, and can
mirror scripts to a local folder, so your own editor and git work on them.

You need a Graal account with staff rights on a server. What you can see and change is decided by
that server, not by the app.

## Features

### Scripts and levels

- **Script editor.** Weapons, classes and NPCs open in tabs, in the Monaco editor known from VS
  Code, with GS2 highlighting, completion and a linter. Tabs can move into their own window.
- **Level editor.** Edit `.nw` levels: tiles, layers, links, signs, chests and NPCs. Neighbouring
  levels are stitched into one canvas.

### Server and players

- **Chat.** Staff channels, server logs and private messages, with saved quick commands.
- **Players.** Search players, warp, message or disconnect them, and edit properties, rights and
  comments.
- **File browser.** Browse, upload, download, rename and move files, with image and animation
  previews.
- **Settings.** Edit server options, server flags and the folder configuration as text.

| Staff chat                                                                                      | File browser                                                                                     |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| <img src="docs/images/staff-chat.webp" alt="Staff chat with clickable level names" width="420"> | <img src="docs/images/file-browser.webp" alt="Server folders and the levels in one" width="420"> |

### Safety nets and automation

- **Snapshots.** The app stores a copy of server options, flags, folder configuration and player
  properties each time it reads them. Compare one with the current text and restore the parts you
  want.
- **Backups.** Export scripts and files to a folder or zip archive, and restore from one.
- **Server sync.** Mirror scripts and files to a workspace folder. Local edits upload when you
  save, and the workspace can be a git repository with automatic commits.
- **Automation.** Run your own commands on events such as a chat message, a player joining or a
  finished sync.
- **Mobile access.** Follow and answer chat from a phone browser. Off by default.

## Install

There are no downloads yet. [Build from source](#build-from-source): one command makes the installer
for your system.

| Platform                                  | File                                                         | Opening a downloaded copy                                                                   |
| ----------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Windows 10 or newer, x64                  | `graal-rc-<version>-win-x64.exe`                             | Unsigned: choose **More info → Run anyway** in SmartScreen                                  |
| macOS 13 or newer, Apple silicon or Intel | `graal-rc-<version>-mac-<arch>.dmg`                          | Unless notarized: open it once, then **System Settings → Privacy & Security → Open Anyway** |
| Linux, x64                                | `graal-rc-<version>-linux-<arch>.AppImage`, `.deb` or `.rpm` | AppImage: `chmod +x` it first                                                               |

## Quick start

1. Start the app and log in with your Graal account.
2. Pick a server from the list. Chat opens as soon as the connection is ready.
3. The **NPCs**, **Classes** and **Weapons** buttons appear in the sidebar once the script server
   accepts your account. Open one and double-click a script.
4. Edit it and press `Ctrl+S` (`Cmd+S` on macOS).

> [!IMPORTANT]
> There is no staging mode. Saving a script, uploading a file or changing a setting affects
> everyone on the server at once. Take a backup before large changes.

## For AI agents

**Using the app from an agent.** While the app is running, a bundled MCP server gives AI tools
access to staff chat, server logs, the NPC list and performance data. Set it up for Claude Code,
Gemini CLI or Codex CLI under **Settings → Integrations**, or run it from a source checkout:

```bash
cd mcp-server && npm install
node index.js      # MCP over stdio; the app must be running and logged in
```

| Tool                                              | Does                                                            |
| ------------------------------------------------- | --------------------------------------------------------------- |
| `rc_status`                                       | Reports the connected server and whether scripting is available |
| `rc_get_chat`, `rc_send_chat`, `rc_send_and_poll` | Reads chat, sends a message, or sends and waits for replies     |
| `rc_list_logs`, `rc_search_logs`, `rc_read_log`   | Lists, searches and reads server logs                           |
| `rc_npc_list`, `rc_npc_create`                    | Lists NPCs, creates one                                         |
| `rc_perf`                                         | Records and reports the app's own performance                   |

Messages are sent as the logged-in account and are visible to other staff. Script files are not
available through MCP; turn on Server sync and let the agent edit the workspace folder.

**Working on the code.** [AGENTS.md](AGENTS.md) holds the commands, the rules that prevent real
failures and the conventions. `CLAUDE.md` imports it, and `.claude/rules/` adds rules for the part
of the code being edited.

## What leaves your machine

- The app talks to the Graal list server and to the game server you choose. The editor and the fonts
  ship with it, so nothing is loaded from other sites.
- Installed builds ask this repository's GitHub releases for updates.
- There is no telemetry. Performance recordings stay on disk until you share them.
- Saved passwords are encrypted with your operating system's credential store. On Linux without a
  keyring they are not saved.
- The local API for AI tools accepts connections from your own computer only. Mobile access opens a
  port to your network and requires a token.

[SECURITY.md](SECURITY.md) describes these surfaces in detail and how to report a problem.

## Known limitations

- The client is built from observing how servers behave. Servers with unusual versions or settings
  may answer in ways it does not understand.
- No game graphics are included. For real tiles in the level editor, pick a tileset image from the
  server in its TileDefs tab, or have the game installed.
- Gmap files are not read. Neighbouring levels are found by file name and by edge links.
- Automatic updates on macOS need a signed build.

## Build from source

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```bash
git clone https://github.com/sevenevesai/graal-rc-client.git
cd graal-rc-client
npm ci
npm run dev              # run with hot reload
npm run check            # types, lint, formatting and tests
npm run package          # installer for this system, written to release/
```

On Linux, packaging also needs `rpm` and `libarchive-tools` from your package manager.

Settings, logs (`graal-rc.log`), snapshots and captures are stored in the app data folder:
`%APPDATA%` on Windows, `~/Library/Application Support` on macOS, `~/.config` on Linux.

## Documentation

| Guide                                | Covers                                              |
| ------------------------------------ | --------------------------------------------------- |
| [Architecture](docs/architecture.md) | Processes, folders, typed IPC, connection lifecycle |
| [Protocol notes](docs/protocol.md)   | Packets, encodings and server behaviour             |
| [Level editor](docs/level-editor.md) | File format, tilesets, stitching                    |
| [Performance](docs/performance.md)   | Recording and comparing captures                    |
| [Releasing](docs/releasing.md)       | Versions, signing, update manifests                 |
| [Changelog](CHANGELOG.md)            | What changed                                        |

## Contributing

Fixes, features and protocol findings are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup,
checks and conventions. Keep account names, server names and private scripts out of issues.

## License

[MIT](LICENSE). Graal RC is not affiliated with or endorsed by the operators of Graal Online; see
[NOTICE.md](NOTICE.md) for names and artwork.
