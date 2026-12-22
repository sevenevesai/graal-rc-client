import type { AddableEntityKind, EntityKind, EntityRef } from '../level/entities';
import { isSameEntity } from '../level/entities';
import type { LevelData } from '../level/types';
import { Icon } from './Icon';

interface EntitiesTabProps {
  level: LevelData;
  selected: EntityRef | null;
  onAdd: (kind: AddableEntityKind) => void;
  onSelect: (ref: EntityRef) => void;
  onEdit: (ref: EntityRef) => void;
  onDelete: (ref: EntityRef) => void;
}

const ADD_BUTTONS: { kind: AddableEntityKind; label: string; className: string }[] = [
  { kind: 'link', label: 'Link', className: 'border-sky-800/60 text-sky-300 hover:bg-sky-900/30' },
  {
    kind: 'sign',
    label: 'Sign',
    className: 'border-amber-800/60 text-amber-300 hover:bg-amber-900/30',
  },
  {
    kind: 'npc',
    label: 'NPC',
    className: 'border-purple-800/60 text-purple-300 hover:bg-purple-900/30',
  },
];

interface EntityGroup {
  kind: EntityKind;
  title: string;
  icon: string;
  iconColor: string;
  rows: { label: string; details: string }[];
  /** Shown instead of rows. A group without this text is left out when it has no rows. */
  emptyText?: string;
}

function groupEntities(level: LevelData): EntityGroup[] {
  return [
    {
      kind: 'link',
      title: 'Links',
      icon: 'link',
      iconColor: 'text-sky-400',
      rows: level.links.map(({ dest, x, y, width, height }) => ({
        label: `→ ${dest}`,
        details: `${x},${y} · ${width}×${height}`,
      })),
      emptyText: 'No links',
    },
    {
      kind: 'sign',
      title: 'Signs',
      icon: 'sms',
      iconColor: 'text-amber-400',
      rows: level.signs.map(({ text, x, y }) => ({
        label: text.split(/\r?\n/)[0].slice(0, 32) || '(empty)',
        details: `${x},${y}`,
      })),
      emptyText: 'No signs',
    },
    {
      kind: 'npc',
      title: 'NPCs',
      icon: 'smart_toy',
      iconColor: 'text-purple-400',
      rows: level.npcs.map(({ image, x, y }) => ({ label: image || '-', details: `${x},${y}` })),
      emptyText: 'No NPCs',
    },
    {
      kind: 'chest',
      title: 'Chests',
      icon: 'inventory_2',
      iconColor: 'text-orange-400',
      rows: level.chests.map(({ item, x, y, signIndex }) => ({
        label: item,
        details: `${x},${y} · sign #${signIndex}`,
      })),
    },
    {
      kind: 'baddy',
      title: 'Baddies',
      icon: 'flag',
      iconColor: 'text-red-400',
      rows: level.baddies.map(({ type, x, y }) => ({
        label: `Type ${type}`,
        details: `${x},${y}`,
      })),
    },
  ];
}

export function EntitiesTab(props: EntitiesTabProps) {
  const { level, selected, onAdd, onSelect, onEdit, onDelete } = props;
  return (
    <>
      <div className="px-2 py-2 border-b border-slate-800 flex items-center gap-1">
        {ADD_BUTTONS.map(({ kind, label, className }) => (
          <button
            key={kind}
            onClick={() => onAdd(kind)}
            title={`Add ${label}`}
            className={`flex-1 h-7 flex items-center justify-center gap-1 rounded border text-xs ${className}`}
          >
            <Icon name="add" className="text-sm" />
            {label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto text-sm">
        {groupEntities(level).map(({ kind, title, icon, iconColor, rows, emptyText }) => {
          if (rows.length === 0 && !emptyText) return null;
          return (
            <div key={kind}>
              <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-slate-500 bg-slate-900/60 border-b border-slate-800">
                {title} {rows.length > 0 && `(${rows.length})`}
              </div>
              {rows.length === 0 && (
                <div className="px-3 py-2 text-xs text-slate-600 italic">{emptyText}</div>
              )}
              {rows.map(({ label, details }, index) => {
                const ref = { kind, index };
                return (
                  <EntityRow
                    key={index}
                    label={label}
                    details={details}
                    icon={icon}
                    iconColor={iconColor}
                    isSelected={selected !== null && isSameEntity(selected, ref)}
                    onSelect={() => onSelect(ref)}
                    onEdit={() => onEdit(ref)}
                    onDelete={() => onDelete(ref)}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="px-3 py-2 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
        Left-click entity to select + drag. Double-click to edit. Backspace deletes.
      </div>
    </>
  );
}

interface EntityRowProps {
  label: string;
  details: string;
  icon: string;
  iconColor: string;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function EntityRow(props: EntityRowProps) {
  const { label, details, icon, iconColor, isSelected, onSelect, onEdit, onDelete } = props;
  return (
    <div
      onClick={onSelect}
      onDoubleClick={onEdit}
      className={`px-2 py-1.5 border-b border-slate-800 cursor-pointer flex items-center gap-2 ${
        isSelected ? 'bg-emerald-600/15' : 'hover:bg-slate-800/50'
      }`}
    >
      <Icon name={icon} className={`text-base ${iconColor}`} />
      <div className="flex-1 min-w-0">
        <div className="text-xs text-slate-200 truncate">{label}</div>
        <div className="text-[10px] text-slate-500 truncate">{details}</div>
      </div>
      <button
        onClick={(event) => {
          event.stopPropagation();
          onEdit();
        }}
        className="text-slate-500 hover:text-emerald-400"
        title="Edit"
      >
        <Icon name="edit" className="text-sm" />
      </button>
      <button
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
        className="text-slate-500 hover:text-red-400"
        title="Delete"
      >
        <Icon name="delete" className="text-sm" />
      </button>
    </div>
  );
}
