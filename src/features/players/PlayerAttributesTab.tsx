import { useState } from 'react';
import { invoke } from '../../lib/ipc';
import { SnapshotRestoreDialog } from '../backup/SnapshotRestoreDialog';
import type { RemoteDraft } from '../../lib/use-remote-draft';
import { restorableAttributes } from './attribute-lines';
import { PlainTextEditor } from './PlainTextEditor';
import type { AttributeSubTab, PlayerProps } from './player-types';
import { RemoteContent } from './RemoteContent';
import { SaveButton } from './SaveButton';
import { SubTabs } from './SubTabs';
import type { EditableAttributes } from './use-player-attributes';

interface PlayerAttributesTabProps {
  account: string;
  attributes: RemoteDraft<EditableAttributes>;
  subTab: AttributeSubTab;
  onSubTabChange: (subTab: AttributeSubTab) => void;
}

export function PlayerAttributesTab({
  account,
  attributes,
  subTab,
  onSubTabChange,
}: PlayerAttributesTabProps) {
  const [isRestoreOpen, setIsRestoreOpen] = useState(false);
  const { saved, setDraft, isModified } = attributes;

  const openBackupFolder = async () => {
    const result = await invoke('backup-open-snapshot-folder', {
      area: 'player-props',
      entity: account,
    });
    if (!result.success) console.error('Failed to open the backups folder:', result.error);
  };

  return (
    <RemoteContent remote={attributes}>
      {(draft) => (
        <>
          <div className="flex justify-between items-center mb-4 border-b border-theme-border">
            <SubTabs
              tabs={[
                { id: 'details', label: 'Details', icon: 'info' },
                {
                  id: 'flags',
                  label: `Flags (${draft.props.flags.length})`,
                  icon: 'flag',
                  isModified: draft.flags !== saved?.flags,
                },
                {
                  id: 'weapons',
                  label: `Weapons (${draft.props.weapons.length})`,
                  icon: 'shield',
                  isModified: draft.weapons !== saved?.weapons,
                },
              ]}
              active={subTab}
              onChange={onSubTabChange}
            />
            <div className="flex items-center gap-1">
              {attributes.wasJustSaved && (
                <span className="text-sm text-success flex items-center gap-1">
                  <span className="material-icons-round text-sm">check_circle</span>
                  Saved
                </span>
              )}
              <ToolButton
                icon="refresh"
                title="Reload from server"
                onClick={() => void attributes.load()}
              />
              <ToolButton
                icon="history"
                title="Restore flags/weapons from a backup..."
                onClick={() => setIsRestoreOpen(true)}
              />
              <ToolButton
                icon="backup"
                title={`Open backups folder for ${account}`}
                onClick={() => void openBackupFolder()}
              />
              {isModified && (
                <SaveButton
                  label="Save Changes"
                  color="bg-purple-500 hover:bg-purple-600"
                  isModified
                  isSaving={attributes.isSaving}
                  onSave={() => void attributes.save()}
                />
              )}
            </div>
          </div>

          {subTab === 'details' && <AttributeDetails props={draft.props} />}
          {subTab === 'flags' && (
            <PlainTextEditor
              // Both editors sit in the same place; without keys they would share one undo history.
              key="flags"
              language="ini"
              value={draft.flags}
              onChange={(flags) => setDraft({ ...draft, flags })}
            />
          )}
          {subTab === 'weapons' && (
            <PlainTextEditor
              key="weapons"
              value={draft.weapons}
              onChange={(weapons) => setDraft({ ...draft, weapons })}
            />
          )}

          <SnapshotRestoreDialog
            isOpen={isRestoreOpen}
            area="player-props"
            entity={account}
            title={`Player: ${account}`}
            fields={[
              { key: 'flags', label: 'Flags', current: draft.flags, language: 'plaintext' },
              { key: 'weapons', label: 'Weapons', current: draft.weapons, language: 'plaintext' },
            ]}
            format="json"
            extractFields={restorableAttributes}
            onApply={({ flags = draft.flags, weapons = draft.weapons }) =>
              setDraft({ ...draft, flags, weapons })
            }
            onClose={() => setIsRestoreOpen(false)}
          />
        </>
      )}
    </RemoteContent>
  );
}

interface ToolButtonProps {
  icon: string;
  title: string;
  onClick: () => void;
}

function ToolButton({ icon, title, onClick }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="p-1.5 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition-colors"
    >
      <span className="material-icons-round text-lg">{icon}</span>
    </button>
  );
}

/** The protocol counts health in half hearts. */
function formatHearts(halfHearts: number): string {
  return (halfHearts / 2).toFixed(1);
}

function AttributeDetails({ props }: { props: PlayerProps }) {
  return (
    <div className="space-y-4 overflow-y-auto flex-1">
      <AttributeGroup
        title="Equipment"
        icon="inventory"
        iconColor="text-purple-500"
        rows={[
          ['Head', props.headImage],
          ['Body', props.bodyImage],
          ['Sword', props.swordImage],
          ['Shield', props.shieldImage],
          ['Animation', props.gani],
          ['Glove Level', String(props.gloveLevel)],
        ]}
      />
      <AttributeGroup
        title="Stats"
        icon="favorite"
        iconColor="text-danger"
        rows={[
          ['Hearts', `${formatHearts(props.curPower)} / ${formatHearts(props.maxPower)}`],
          ['Arrows', String(props.arrowCount)],
          ['Bombs', String(props.bombCount)],
          ['Level', props.level],
        ]}
      />
    </div>
  );
}

interface AttributeGroupProps {
  title: string;
  icon: string;
  iconColor: string;
  rows: readonly (readonly [label: string, value: string])[];
}

function AttributeGroup({ title, icon, iconColor, rows }: AttributeGroupProps) {
  return (
    <div className="bg-surface-light dark:bg-surface-dark rounded-xl p-4">
      <h3 className="text-sm font-semibold text-theme-text mb-4 flex items-center gap-2">
        <span className={`material-icons-round ${iconColor}`}>{icon}</span>
        {title}
      </h3>
      <div className="grid grid-cols-2 gap-3">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between py-2 px-3 bg-white dark:bg-slate-700 rounded-lg"
          >
            <span className="text-sm text-theme-muted">{label}</span>
            <span
              className="text-sm font-medium text-theme-text truncate max-w-[150px]"
              title={value}
            >
              {value || '-'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
