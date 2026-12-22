interface SaveButtonProps {
  label: string;
  isModified: boolean;
  isSaving: boolean;
  onSave: () => void;
  /** Background classes. */
  color: string;
}

export function SaveButton({ label, isModified, isSaving, onSave, color }: SaveButtonProps) {
  return (
    <button
      onClick={onSave}
      disabled={!isModified || isSaving}
      className={`px-4 py-2 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${color}`}
    >
      <span className={`material-icons-round text-lg ${isSaving ? 'animate-spin' : ''}`}>
        {isSaving ? 'refresh' : 'save'}
      </span>
      {isSaving ? 'Saving...' : label}
    </button>
  );
}

export function UnsavedChangesNote() {
  return (
    <span className="text-xs text-warning flex items-center gap-1">
      <span className="material-icons-round text-sm">warning</span>
      Unsaved changes
    </span>
  );
}
