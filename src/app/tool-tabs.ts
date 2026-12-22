import { scriptLabel } from './scripts/script-label';
import { isScriptTool, SCRIPT_TOOLS, TOOLS, type ScriptToolId } from './tools';
import type { AppState } from './use-app-state';

export interface ToolTab {
  /** Unique within its tool. */
  readonly key: string;
  readonly label: string;
  readonly onSelect: () => void;
  /** Only on tabs that can be closed. */
  readonly onClose?: () => void;
  /** Only on tabs that can move to their own window. */
  readonly onPopOut?: () => void;
}

export interface TabStrip {
  readonly tabs: readonly ToolTab[];
  readonly activeKey: string;
}

/** Key of the tab a tool opens with: its list, or its only view. */
const MAIN_TAB = '';

/** The tabs of the tool on screen: channels, players, or scripts. */
export function toolTabs(app: AppState): TabStrip {
  const { activeTool } = app;
  if (activeTool === 'chat') return channelTabs(app);
  if (activeTool === 'players') return playerTabs(app);
  if (isScriptTool(activeTool)) return scriptTabs(app, activeTool);
  const { title } = TOOLS[activeTool];
  return { tabs: [{ key: MAIN_TAB, label: title, onSelect: () => {} }], activeKey: MAIN_TAB };
}

function channelTabs({ chat }: AppState): TabStrip {
  return {
    tabs: chat.channels.map((channel) => ({
      key: channel,
      label: channel,
      onSelect: () => chat.select(channel),
    })),
    activeKey: chat.active,
  };
}

function playerTabs({ players }: AppState): TabStrip {
  const list = { key: MAIN_TAB, label: 'Player List', onSelect: () => players.select(null) };
  const profiles = players.open.map(({ account }) => ({
    key: account,
    label: account,
    onSelect: () => players.select(account),
    onClose: () => players.close(account),
  }));
  return { tabs: [list, ...profiles], activeKey: players.selected?.account ?? MAIN_TAB };
}

function scriptTabs({ scripts }: AppState, tool: ScriptToolId): TabStrip {
  const { kind, listTitle } = SCRIPT_TOOLS[tool];
  const { tabs, active, select, close, popOut } = scripts[tool];
  const list = { key: MAIN_TAB, label: listTitle, onSelect: () => select(null) };
  const editors = tabs.map(({ name }) => ({
    key: name,
    label: scriptLabel(kind, name),
    onSelect: () => select(name),
    onClose: () => void close(name),
    onPopOut: () => void popOut(name),
  }));
  return { tabs: [list, ...editors], activeKey: active ?? MAIN_TAB };
}
