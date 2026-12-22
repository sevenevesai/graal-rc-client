# Security

Graal RC holds server administration credentials, so please report vulnerabilities privately: use
[**Report a vulnerability**](https://github.com/sevenevesai/graal-rc-client/security/advisories/new)
on the repository's Security tab. Say what an attacker can do, and how to reproduce it. Do not
include real passwords, tokens or account names.

Fixes go into the latest release only.

## What the app exposes

- **Local MCP API**, `127.0.0.1:14850`, always on while the app runs. It sends chat as the
  logged-in account. It has no token: any program running as you can use it. It refuses requests
  that carry an `Origin` header or a non-loopback `Host`, which keeps web pages out.
- **Mobile access**, off by default. It listens on every network interface, over plain HTTP, and
  needs a random token for each request. Anyone with the link can chat and send private messages
  as you, so use it on networks you trust or over a VPN.
- **Automation hooks** run shell commands you configure, with chat text, player names and script
  names in environment variables. Strangers write those values. On Windows, where `cmd.exe` expands
  variables before it reads the command, the app replaces the characters it gives a meaning to.
  Elsewhere, always write `"$GRAAL_CHAT_MESSAGE"` with the quotes. On every system, do not start an
  argument with such a value: text beginning with `-` or `@` can be read as an option or a file
  name by the program you call.
- **Saved passwords** are encrypted with the operating system's credential store through Electron
  `safeStorage`. Where the system has no secure store, they are not saved.
- **Windows** run sandboxed, with context isolation and no Node.js access. A content security policy
  allows no scripts from outside the app.
