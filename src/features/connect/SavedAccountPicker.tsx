import { useEffect, useRef, useState } from 'react';
import { TextInput } from '@mantine/core';
import type { SavedAccount } from './saved-accounts';

interface SavedAccountPickerProps {
  readonly value: string;
  readonly inputClassNames: { readonly label: string; readonly input: string };
  readonly accounts: readonly SavedAccount[];
  readonly onChange: (account: string) => void;
  readonly onSelect: (saved: SavedAccount) => void;
  readonly onForget: (account: string) => void;
}

/** The account field, with a list of saved accounts to fill the form from. */
export function SavedAccountPicker({
  value,
  inputClassNames,
  accounts,
  onChange,
  onSelect,
  onForget,
}: SavedAccountPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isOpen]);

  return (
    <div className="relative" ref={containerRef}>
      <TextInput
        label="Account"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        placeholder="Graal ID"
        classNames={{ ...inputClassNames, input: `${inputClassNames.input} pr-10` }}
      />
      {accounts.length > 0 && (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="absolute right-2 top-[30px] p-1 text-slate-400 hover:text-white transition-colors"
          title="Saved accounts"
        >
          <span className="material-icons-round text-lg">
            {isOpen ? 'expand_less' : 'expand_more'}
          </span>
        </button>
      )}

      {isOpen && accounts.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl z-50 max-h-48 overflow-y-auto">
          {accounts.map((saved) => (
            <div
              key={saved.account}
              onClick={() => {
                onSelect(saved);
                setIsOpen(false);
              }}
              className="flex items-center justify-between px-3 py-2 hover:bg-slate-700 cursor-pointer group"
            >
              <div className="flex-1 min-w-0">
                <div className="text-white text-sm font-medium truncate">{saved.account}</div>
                {saved.nickname && saved.nickname !== saved.account && (
                  <div className="text-slate-400 text-xs truncate">{saved.nickname}</div>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onForget(saved.account);
                }}
                className="p-1 text-slate-500 hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remove account"
              >
                <span className="material-icons-round text-sm">close</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
