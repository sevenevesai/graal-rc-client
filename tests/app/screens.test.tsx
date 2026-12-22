import { MantineProvider } from '@mantine/core';
import { renderToString } from 'react-dom/server';
import type { ComponentType } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOOLS, type ToolId } from '../../src/app/tools';
import type * as AppStateModule from '../../src/app/use-app-state';
import type { ConnectionPhase } from '../../src/features/connect/use-connection';

// Both need a real browser.
vi.mock('../../src/editor/monaco', () => ({ Editor: () => null, DiffEditor: () => null }));
vi.mock('../../src/lib/use-dark-mode', () => ({ useIsDarkMode: () => false }));

/** Lets a test put the app on a screen that normally needs a server. */
const screen = vi.hoisted(() => ({ change: (app: unknown) => app }));
vi.mock('../../src/app/use-app-state', async (importOriginal) => {
  const original = await importOriginal<typeof AppStateModule>();
  return { ...original, useAppState: () => screen.change(original.useAppState()) };
});

const SERVER = {
  name: 'My Server',
  category: 'GOLD',
  language: 'English',
  description: 'A test server',
  playercount: 3,
  address: { host: '127.0.0.1', port: 14900 },
};

function show(phase: ConnectionPhase, activeTool: ToolId = 'chat'): void {
  screen.change = (app) => {
    const state = app as AppStateModule.AppState;
    const connection = {
      ...state.connection,
      phase,
      servers: [SERVER],
      serverName: SERVER.name,
      npcServer: { status: 'connected' as const, message: '' },
    };
    return {
      ...state,
      activeTool,
      hasNpcServer: true,
      connection,
    } satisfies AppStateModule.AppState;
  };
}

let App: ComponentType;

function render(): string {
  return renderToString(
    <MantineProvider>
      <App />
    </MantineProvider>,
  );
}

function stubBrowser(): void {
  const stored = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('window', { localStorage, innerWidth: 1200, innerHeight: 800 });
  vi.stubGlobal('navigator', { platform: 'Win32', userAgent: 'test' });
  vi.stubGlobal('document', {
    body: null,
    documentElement: { classList: { contains: () => false } },
  });
}

/** The app pulls in every feature, which takes long to compile on a busy machine. */
const IMPORT_TIMEOUT_MS = 60_000;

beforeAll(async () => {
  stubBrowser(); // Some modules look at the platform while they load.
  ({ App } = await import('../../src/app/App'));
}, IMPORT_TIMEOUT_MS);

beforeEach(() => {
  stubBrowser();
  const { error } = console;
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    // React says this about every layout effect it skips on a server.
    if (!String(args[0]).includes('useLayoutEffect does nothing on the server')) error(...args);
  });
});

// Effects do not run here, so this only shows that every screen can render.
describe('screens', () => {
  it('starts at the login form', () => {
    screen.change = (app) => app;
    expect(render()).toContain('Remember me');
  });

  it('lists servers with their category', () => {
    show({ name: 'server-list', connectingTo: null });
    const html = render();
    expect(html).toContain('My Server');
    expect(html).toContain('Gold');
  });

  it('offers to cancel a login that is under way', () => {
    show({ name: 'server-list', connectingTo: SERVER.name });
    expect(render()).toContain('Cancel');
  });

  it.each(Object.keys(TOOLS) as ToolId[])('shows the %s tool', (tool) => {
    show({ name: 'connected' }, tool);
    expect(render()).toContain(TOOLS[tool].title);
  });
});
