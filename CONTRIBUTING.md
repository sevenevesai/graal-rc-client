# Contributing

Bug reports, fixes and features are welcome. For anything larger than a fix, open an issue first,
so the approach can be agreed before you spend time on it.

## Set up

You need Node.js 22.12 or newer and a Graal account with staff rights on a server to use the app
beyond its login screen.

```bash
npm ci
npm run dev        # starts the app with hot reload
```

The development build keeps its settings apart from an installed copy, but both want port 14850 for
the local API; the second one to start runs without it.

## Before you open a pull request

```bash
npm run check      # types, lint, formatting and tests: the same checks as CI
```

`npm run format` fixes formatting. Add tests for logic that can run without a server: parsers,
encoders, rules and state changes all have examples in `tests/`. Say in the pull request what you
tried by hand, because CI cannot log in to a server.

Test against a server you are allowed to change. Many actions in this app take effect immediately
for everyone on it.

## Conventions

- [docs/architecture.md](docs/architecture.md) explains where code goes and how the processes talk.
- `dependencies` in `package.json` holds only what the app loads from `node_modules` at run time. Vite
  bundles the rest, which belongs in `devDependencies`; otherwise it ships twice.
- TypeScript is strict. Avoid `any`: use `unknown` and narrow it.
- One concern per file. Logic that needs neither React nor Electron gets its own file and a test.
- Handle every error visibly: return it, show it or log it. When one is ignored on purpose, say why
  in a comment.
- Comments explain what the code cannot: a server quirk, an invariant, the reason for an odd choice.
  Do not describe what the next line does or how the code used to look.
- Never log passwords, tokens or script contents.
- Leave out real account names, server names and private scripts, in code, tests, issues and
  screenshots.

## Commits

Use a short imperative subject, for example `Fix folder refusals holding up other downloads`.
Describe the reason in the body when it is not obvious. Add user-visible changes to `Unreleased` in
`CHANGELOG.md`.

By contributing you agree that your work is released under the MIT licence.
