import { useMemo, useState } from 'react';
import type { editor } from 'monaco-editor';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import type { ContextMenuItem } from '../../components/SmartContextMenu';
import { invoke } from '../../lib/ipc';
import type { NewNpc } from './new-npc';
import { NpcCreateDialog } from './NpcCreateDialog';
import { ScriptListPanel, type ListNotice, type ScriptListState } from './ScriptListPanel';
import { SCRIPT_KINDS } from './script-kinds';
import { useScriptList } from './use-script-list';

export interface NPCInfo {
  id: number;
  name: string;
  type: string;
  level: string;
}

export interface OpenNPC extends NPCInfo {
  /** Live editor text. */
  script: string;
  /** Baseline for the save-conflict check; see `OpenWeapon.serverScript`. */
  serverScript?: string;
  isModified: boolean;
  viewState?: editor.ICodeEditorViewState | null;
  viewMode: 'script' | 'flags';
  /** Live text of the flags editor, one `key=value` per line. */
  flags?: string;
  originalFlags?: string;
  flagsLoaded?: boolean;
  flagsModified?: boolean;
  flagsViewState?: editor.ICodeEditorViewState | null;
}

export interface NpcsPanelCachedState extends ScriptListState {
  filterType: string;
}

interface NPCsPanelProps {
  openNPCs?: OpenNPC[];
  activeNPC?: string;
  onOpenNPC?: (npc: NPCInfo, options?: { viewMode?: 'script' | 'flags' }) => void;
  /** An already open NPC was clicked. */
  onSelectNPC?: (npcName: string) => void;
  /** The NPC was deleted, so its tab has to go. */
  onCloseNPC?: (npcName: string) => void;
  cachedState?: NpcsPanelCachedState;
  onStateChange?: (state: NpcsPanelCachedState) => void;
}

const ROW_HEIGHT_PX = 52;
const ALL_TYPES = 'all';
/** The server announces a new NPC in a separate packet, a moment after accepting it. */
const NEW_NPC_ANNOUNCE_MS = 500;
/** Shown in the create dialog when the next free id cannot be read. */
const FIRST_NPC_ID = 1000;

const LABELS = { title: 'NPCs', singular: 'NPC', plural: 'NPCs' };

const TYPE_ICONS: Readonly<Record<string, string>> = {
  object: 'inventory_2',
  monster: 'pest_control',
  dbnpc: 'storage',
};

const iconOf = (npc: NPCInfo) => TYPE_ICONS[npc.type.toLowerCase()] ?? SCRIPT_KINDS.npc.icon;
const detailOf = (npc: NPCInfo) =>
  npc.type ? `${npc.level || 'No level'} • ${npc.type}` : npc.level || 'No level';
const searchTextsOf = (npc: NPCInfo) => [npc.name, npc.level];

async function fetchNpcs(): Promise<NPCInfo[]> {
  const result = await invoke('get-npc-list');
  if (!result.success) throw new Error(result.error);
  return result.npcs;
}

export function NPCsPanel({
  openNPCs = [],
  activeNPC,
  onOpenNPC,
  onSelectNPC,
  onCloseNPC,
  cachedState,
  onStateChange,
}: NPCsPanelProps) {
  const list = useScriptList(fetchNpcs);
  const [filterType, setFilterType] = useState(cachedState?.filterType || ALL_TYPES);
  const [nextNpcId, setNextNpcId] = useState(FIRST_NPC_ID);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NPCInfo | null>(null);
  const [notice, setNotice] = useState<ListNotice | null>(null);

  const types = useMemo(
    () => [...new Set(list.items.map((npc) => npc.type).filter(Boolean))].sort(),
    [list.items],
  );
  const filteredNpcs = useMemo(
    () =>
      filterType === ALL_TYPES ? list.items : list.items.filter((npc) => npc.type === filterType),
    [list.items, filterType],
  );

  const changeFilterType = (type: string) => {
    setFilterType(type);
    onStateChange?.({
      searchQuery: cachedState?.searchQuery ?? '',
      scrollTop: cachedState?.scrollTop ?? 0,
      filterType: type,
    });
  };

  const openCreateDialog = async () => {
    const result = await invoke('get-next-npc-id');
    if (result.success) setNextNpcId(result.nextId);
    else console.error('Failed to get the next NPC id:', result.error);
    setIsCreating(true);
  };

  const create = async (npc: NewNpc) => {
    setIsCreating(false);
    setNotice(null);
    const result = await invoke('create-npc', npc);
    if (!result.success) {
      setNotice({ text: `Could not create "${npc.name}": ${result.error}`, isError: true });
      return;
    }
    setTimeout(() => void list.refresh(), NEW_NPC_ANNOUNCE_MS);
  };

  const remove = async (npc: NPCInfo) => {
    setDeleteTarget(null);
    setNotice(null);
    const result = await invoke('delete-npc', { name: npc.name });
    if (!result.success) {
      setNotice({ text: `Could not delete "${npc.name}": ${result.error}`, isError: true });
      return;
    }
    list.removeWhere((other) => other.id === npc.id);
    onCloseNPC?.(npc.name);
  };

  const reset = async (npc: NPCInfo) => {
    const result = await invoke('reset-npc', { name: npc.name });
    setNotice(
      result.success
        ? { text: `NPC "${npc.name}" has been reset.`, isError: false }
        : { text: `Could not reset "${npc.name}": ${result.error}`, isError: true },
    );
  };

  const menuItemsOf = (npc: NPCInfo): ContextMenuItem[] => [
    { id: 'edit', label: 'Edit Script', icon: 'edit', onClick: () => onOpenNPC?.(npc) },
    {
      id: 'flags',
      label: 'Edit Flags',
      icon: 'flag',
      onClick: () => onOpenNPC?.(npc, { viewMode: 'flags' }),
    },
    { id: 'reset', label: 'Reset NPC', icon: 'refresh', onClick: () => void reset(npc) },
    { id: 'divider', divider: true },
    {
      id: 'delete',
      label: 'Delete',
      icon: 'delete',
      danger: true,
      onClick: () => setDeleteTarget(npc),
    },
  ];

  return (
    <>
      <ScriptListPanel
        panelId="npcs"
        labels={LABELS}
        icon={SCRIPT_KINDS.npc.icon}
        color={SCRIPT_KINDS.npc.color}
        rowHeightPx={ROW_HEIGHT_PX}
        list={list}
        items={filteredNpcs}
        searchTextsOf={searchTextsOf}
        iconOf={iconOf}
        detailOf={detailOf}
        menuItemsOf={menuItemsOf}
        openScripts={openNPCs}
        activeName={activeNPC}
        filterControls={
          <select
            value={filterType}
            onChange={(e) => changeFilterType(e.target.value)}
            className="px-3 py-2 bg-surface-light dark:bg-surface-dark border border-input-light dark:border-input-dark rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
          >
            <option value={ALL_TYPES}>All Types</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        }
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        onCreate={() => void openCreateDialog()}
        onOpen={(npc) => onOpenNPC?.(npc)}
        onSelect={onSelectNPC}
        cachedState={cachedState}
        onStateChange={(state) => onStateChange?.({ ...state, filterType })}
      />

      {isCreating && (
        <NpcCreateDialog
          nextId={nextNpcId}
          onConfirm={(npc) => void create(npc)}
          onCancel={() => setIsCreating(false)}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Delete NPC"
        message={`Delete NPC "${deleteTarget?.name}"? This cannot be undone.`}
        confirmText="Delete"
        danger
        onConfirm={() => {
          if (deleteTarget) void remove(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
