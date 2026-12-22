import type { RemoteDraft } from '../../lib/use-remote-draft';
import { PlainTextEditor } from './PlainTextEditor';
import { hasRight, RIGHT_DEFINITIONS, toggleRight } from './player-rights';
import type { RightsSubTab } from './player-types';
import { RemoteContent } from './RemoteContent';
import { SaveButton, UnsavedChangesNote } from './SaveButton';
import { SubTabs } from './SubTabs';
import type { EditableRights } from './use-player-rights';

interface PlayerRightsTabProps {
  rights: RemoteDraft<EditableRights>;
  subTab: RightsSubTab;
  onSubTabChange: (subTab: RightsSubTab) => void;
}

export function PlayerRightsTab({ rights, subTab, onSubTabChange }: PlayerRightsTabProps) {
  return (
    <RemoteContent remote={rights}>
      {(draft) => (
        <>
          <div className="flex items-center justify-between mb-4 border-b border-theme-border">
            <SubTabs
              tabs={[
                { id: 'permissions', label: 'Permissions', icon: 'admin_panel_settings' },
                { id: 'folders', label: 'Folders', icon: 'folder_shared' },
              ]}
              active={subTab}
              onChange={onSubTabChange}
            />
            {rights.isModified && <UnsavedChangesNote />}
          </div>

          {subTab === 'permissions' ? (
            <Permissions draft={draft} onChange={rights.setDraft} />
          ) : (
            <>
              <p className="text-xs text-theme-muted mb-2">
                One folder path per line. Use commas to separate multiple entries on one line.
              </p>
              <PlainTextEditor
                value={draft.folders}
                onChange={(folders) => rights.setDraft({ ...draft, folders })}
              />
            </>
          )}

          <div className="flex justify-end pt-4 mt-4 border-t border-theme-border">
            <SaveButton
              label="Save Rights"
              color="bg-indigo-500 hover:bg-indigo-600"
              isModified={rights.isModified}
              isSaving={rights.isSaving}
              onSave={() => void rights.save()}
            />
          </div>
        </>
      )}
    </RemoteContent>
  );
}

interface PermissionsProps {
  draft: EditableRights;
  onChange: (draft: EditableRights) => void;
}

function Permissions({ draft, onChange }: PermissionsProps) {
  return (
    <div className="flex-1 overflow-y-auto space-y-4">
      <div className="bg-surface-light dark:bg-surface-dark rounded-xl p-4">
        <h3 className="text-sm font-semibold text-theme-text mb-4 flex items-center gap-2">
          <span className="material-icons-round text-indigo-500">security</span>
          Account Rights
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {RIGHT_DEFINITIONS.map(({ bit, label, description }) => (
            <label
              key={bit}
              className="flex items-center gap-2 py-2 px-3 bg-white dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 cursor-pointer transition-colors"
              title={description}
            >
              <input
                type="checkbox"
                checked={hasRight(draft.rights, bit)}
                onChange={() => onChange({ ...draft, rights: toggleRight(draft.rights, bit) })}
                className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="text-sm text-theme-text">{label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="bg-surface-light dark:bg-surface-dark rounded-xl p-4">
        <h3 className="text-sm font-semibold text-theme-text mb-4 flex items-center gap-2">
          <span className="material-icons-round text-cyan-500">language</span>
          Allowed IP Range
        </h3>
        <input
          type="text"
          placeholder="e.g., 192.168.1.* or leave empty for any IP"
          value={draft.ipRange}
          onChange={(e) => onChange({ ...draft, ipRange: e.target.value })}
          className="w-full px-3 py-2 bg-white dark:bg-slate-700 border border-input-light dark:border-input-dark rounded-lg text-sm text-theme-text placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
        <p className="mt-2 text-xs text-theme-muted">
          Use * as wildcard. Multiple ranges can be separated by commas.
        </p>
      </div>
    </div>
  );
}
