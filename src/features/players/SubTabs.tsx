interface SubTab<Id extends string> {
  id: Id;
  label: string;
  icon: string;
  isModified?: boolean;
}

interface SubTabsProps<Id extends string> {
  tabs: readonly SubTab<Id>[];
  active: Id;
  onChange: (id: Id) => void;
}

export function SubTabs<Id extends string>({ tabs, active, onChange }: SubTabsProps<Id>) {
  return (
    <div className="flex gap-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg flex items-center gap-2 transition-colors ${
            tab.id === active
              ? 'bg-gray-100 dark:bg-slate-800 text-primary border-b-2 border-primary'
              : 'text-theme-muted hover:text-gray-700 dark:hover:text-slate-300'
          }`}
        >
          <span className="material-icons-round text-base">{tab.icon}</span>
          {tab.label}
          {tab.isModified && <span className="w-2 h-2 rounded-full bg-warning" />}
        </button>
      ))}
    </div>
  );
}
