import type { ReactNode } from 'react';

interface RestoreSummaryProps {
  uploaded: number;
  skipped: number;
  failed: number;
  warnings?: readonly string[];
  errors: readonly string[];
  /** Shown below the totals. */
  children?: ReactNode;
}

export function RestoreSummary(props: RestoreSummaryProps) {
  const { uploaded, skipped, failed, warnings = [], errors, children } = props;
  return (
    <div className="py-6">
      <div className="flex items-center justify-center mb-6">
        <div className="w-16 h-16 rounded-full bg-success/15 flex items-center justify-center">
          <span className="material-icons-round text-4xl text-success">check</span>
        </div>
      </div>
      <h4 className="text-lg font-medium text-center text-theme-text mb-6">Restore Complete</h4>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Total label="Uploaded" count={uploaded} style="bg-success/10 text-success" />
        <Total
          label="Skipped"
          count={skipped}
          style="bg-inset-light dark:bg-inset-dark/50 text-theme-muted"
        />
        <Total label="Failed" count={failed} style="bg-danger/10 text-danger" />
      </div>
      {children}
      <Messages
        title="Warnings"
        messages={warnings}
        style="bg-warning/10 border-warning/30 text-warning"
      />
      <Messages
        title="Errors"
        messages={errors}
        style="bg-danger/10 border-danger/30 text-danger"
      />
    </div>
  );
}

function Total({ label, count, style }: { label: string; count: number; style: string }) {
  return (
    <div className={`text-center p-4 rounded-lg ${style}`}>
      <div className="text-2xl font-bold">{count}</div>
      <div className="text-sm">{label}</div>
    </div>
  );
}

function Messages(props: { title: string; messages: readonly string[]; style: string }) {
  if (props.messages.length === 0) return null;
  return (
    <div className={`border rounded-lg p-4 mb-4 ${props.style}`}>
      <h5 className="font-medium mb-2">{props.title}:</h5>
      <ul className="text-sm space-y-1 max-h-32 overflow-y-auto">
        {props.messages.map((message, index) => (
          <li key={index}>{message}</li>
        ))}
      </ul>
    </div>
  );
}
