import { useState } from 'react';
import type {
  ScriptArchive,
  ScriptNames,
  ScriptRestoreRequest,
  ScriptRestoreResults,
} from '../../../shared/backup';
import { invoke, onEvent } from '../../lib/ipc';
import {
  countConflicts,
  selectAllScripts,
  sumCounts,
  toScriptNames,
  type SelectedNames,
} from './archive-selection';
import { countScripts } from './backup-config';
import { RestoreDialog, type ArchivePreviewProps } from './RestoreDialog';
import {
  DialogBody,
  DialogButton,
  DialogFooter,
  Notice,
  OverwriteToggle,
  ShortList,
} from './RestoreDialogParts';
import { RestoreSummary } from './RestoreSummary';
import { SCRIPT_GROUPS } from './script-groups';
import { ScriptChecklist } from './ScriptChecklist';
import type { RestoreOperations } from './use-archive-restore';

type ScriptSelection = Omit<ScriptRestoreRequest, 'archivePath'>;

const OPERATIONS: RestoreOperations<ScriptArchive, ScriptSelection, ScriptRestoreResults> = {
  chooseArchive: () => invoke('restore-select-archive'),
  readArchive: (archivePath) => invoke('restore-validate-archive', { archivePath }),
  restore: (archivePath, selection) => invoke('restore-scripts', { archivePath, ...selection }),
  cancel: () => invoke('restore-cancel'),
  onProgress: (listener) => onEvent('restore-progress', listener),
};

interface RestoreScriptsDialogProps {
  /** Scripts the server has now, to point out what would be overwritten. */
  existing: ScriptNames;
  onClose: () => void;
  onRestored: () => void;
}

export function RestoreScriptsDialog(props: RestoreScriptsDialogProps) {
  return (
    <RestoreDialog
      title="Restore Scripts from Backup"
      icon="cloud_upload"
      instructions={
        'Choose a backup ZIP file created with the "Graal (.txt)" export format. The archive ' +
        'should contain weapons/, scripts/, and/or npcs/ folders.'
      }
      operations={OPERATIONS}
      renderPreview={(preview) => <ScriptArchivePreview {...preview} existing={props.existing} />}
      renderResults={(results) => <ScriptRestoreSummary results={results} />}
      onClose={props.onClose}
      onRestored={props.onRestored}
    />
  );
}

function ScriptArchivePreview(
  props: ArchivePreviewProps<ScriptArchive, ScriptSelection> & { existing: ScriptNames },
) {
  const { archive, existing } = props;
  const [selected, setSelected] = useState<SelectedNames>(() => selectAllScripts(archive));
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const conflicts = countConflicts(archive, existing);
  const selectedNames = toScriptNames(selected);
  const selectedCount = countScripts(selectedNames);

  return (
    <>
      <DialogBody>
        <div className="space-y-6">
          <div className="text-sm text-theme-muted bg-inset-light dark:bg-inset-dark/50 rounded-lg p-3">
            <span className="font-medium">Archive:</span> {props.archiveName}
          </div>
          {archive.warnings.length > 0 && (
            <Notice tone="warning" title="Warnings">
              <ShortList lines={archive.warnings} noun="warnings" />
            </Notice>
          )}
          {conflicts > 0 && (
            <Notice
              tone="info"
              title={`${conflicts} item${conflicts > 1 ? 's' : ''} already exist on server`}
            >
              Enable &quot;Overwrite existing&quot; to replace them, or they will be skipped.
            </Notice>
          )}
          <OverwriteToggle
            label="Overwrite existing scripts"
            checked={overwriteExisting}
            onChange={setOverwriteExisting}
          />
          <div className="grid gap-4">
            {SCRIPT_GROUPS.map(({ group, label }) => (
              <ScriptChecklist
                key={group}
                label={label}
                scripts={archive[group]}
                existing={existing[group]}
                selected={selected[group]}
                onChange={(names) => setSelected({ ...selected, [group]: names })}
              />
            ))}
          </div>
        </div>
      </DialogBody>
      <DialogFooter note={`${selectedCount} items selected`}>
        <DialogButton label="Back" onClick={props.onBack} />
        <DialogButton
          label="Restore Selected"
          isPrimary
          disabled={selectedCount === 0}
          onClick={() => props.onRestore({ selected: selectedNames, overwriteExisting })}
        />
      </DialogFooter>
    </>
  );
}

function ScriptRestoreSummary({ results }: { results: ScriptRestoreResults }) {
  const { success, skipped, failed, errors } = results;
  return (
    <RestoreSummary
      uploaded={sumCounts(success)}
      skipped={sumCounts(skipped)}
      failed={sumCounts(failed)}
      errors={errors}
    >
      <div className="text-sm text-theme-muted space-y-1 mb-4">
        {SCRIPT_GROUPS.map(({ group, label }) => (
          <div key={group}>
            {label}: {success[group]} uploaded, {skipped[group]} skipped, {failed[group]} failed
          </div>
        ))}
      </div>
    </RestoreSummary>
  );
}
