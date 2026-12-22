import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { InputDialog } from '../../components/InputDialog';
import type { ScriptListLabels } from './ScriptListHeader';
import { ScriptListPanel, type ListNotice, type ScriptListState } from './ScriptListPanel';
import type { NamedItem } from './script-list';
import { useScriptList } from './use-script-list';

const ROW_HEIGHT_PX = 44;

type Outcome = { success: true } | { success: false; error: string };

/** What sets one kind of name-addressed script apart. Define it once, outside the component. */
export interface NamedScriptSource {
  panelId: string;
  labels: ScriptListLabels;
  icon: string;
  color: string;
  namePlaceholder: string;
  /** Rejects when the list cannot be fetched. */
  list: () => Promise<readonly NamedItem[]>;
  create: (name: string) => Promise<Outcome>;
  remove: (name: string) => Promise<Outcome>;
}

interface NamedScriptPanelProps {
  source: NamedScriptSource;
  openScripts: ReadonlyArray<{ name: string; isModified: boolean }>;
  activeName?: string;
  onOpen?: (script: NamedItem) => void;
  onSelect?: (name: string) => void;
  onClose?: (name: string) => void;
  cachedState?: ScriptListState;
  onStateChange?: (state: ScriptListState) => void;
}

const nameOf = (item: NamedItem) => [item.name];

/** Script list for weapons and classes, which the server identifies by name alone. */
export function NamedScriptPanel({
  source,
  openScripts,
  activeName,
  onOpen,
  onSelect,
  onClose,
  cachedState,
  onStateChange,
}: NamedScriptPanelProps) {
  const list = useScriptList(source.list);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<ListNotice | null>(null);
  const { singular } = source.labels;

  const create = async (name: string) => {
    setIsCreating(false);
    setNotice(null);
    const result = await source.create(name);
    if (!result.success) {
      setNotice({ text: `Could not create "${name}": ${result.error}`, isError: true });
      return;
    }
    list.add({ name });
    onOpen?.({ name });
  };

  const remove = async (name: string) => {
    setDeleteTarget(null);
    setNotice(null);
    const result = await source.remove(name);
    if (!result.success) {
      setNotice({ text: `Could not delete "${name}": ${result.error}`, isError: true });
      return;
    }
    list.removeWhere((item) => item.name === name);
    onClose?.(name);
  };

  return (
    <>
      <ScriptListPanel
        panelId={source.panelId}
        labels={source.labels}
        icon={source.icon}
        color={source.color}
        rowHeightPx={ROW_HEIGHT_PX}
        list={list}
        items={list.items}
        searchTextsOf={nameOf}
        menuItemsOf={(item) => [
          { id: 'edit', label: 'Edit', icon: 'edit', onClick: () => onOpen?.(item) },
          {
            id: 'delete',
            label: 'Delete',
            icon: 'delete',
            danger: true,
            onClick: () => setDeleteTarget(item.name),
          },
        ]}
        openScripts={openScripts}
        activeName={activeName}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        onCreate={() => setIsCreating(true)}
        onOpen={(item) => onOpen?.(item)}
        onSelect={onSelect}
        cachedState={cachedState}
        onStateChange={onStateChange}
      />

      <InputDialog
        isOpen={isCreating}
        title={`Create New ${singular}`}
        label={`${singular} Name`}
        placeholder={source.namePlaceholder}
        onConfirm={(name) => void create(name)}
        onCancel={() => setIsCreating(false)}
      />

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title={`Delete ${singular}`}
        message={`Delete ${singular.toLowerCase()} "${deleteTarget}"? This cannot be undone.`}
        confirmText="Delete"
        danger
        onConfirm={() => {
          if (deleteTarget !== null) void remove(deleteTarget);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
