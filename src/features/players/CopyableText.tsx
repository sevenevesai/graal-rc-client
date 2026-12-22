import { useEffect, useState } from 'react';

const COPIED_FEEDBACK_MS = 1500;

interface CopyableTextProps {
  text: string;
  /** Shown but not offered for copying, for labels that stand in for a missing value. */
  isDisabled?: boolean;
  className: string;
}

/** Text that a click copies to the clipboard. */
export function CopyableText({ text, isDisabled = false, className }: CopyableTextProps) {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  if (isDisabled) return <span className={`block truncate ${className}`}>{text}</span>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
    } catch (e) {
      console.error('Failed to copy:', e);
    }
  };

  return (
    <span
      className="inline-flex items-center gap-0.5 max-w-full group cursor-pointer hover:bg-hover-light dark:hover:bg-hover-dark rounded px-1 -ml-1"
      onClick={(e) => {
        e.stopPropagation();
        void copy();
      }}
      title="Click to copy"
    >
      <span className={`truncate ${className}`}>{text}</span>
      <span
        className={`material-icons-round text-xs leading-none transition-opacity shrink-0 ${
          isCopied ? 'text-emerald-500' : 'text-gray-400 opacity-0 group-hover:opacity-100'
        }`}
      >
        {isCopied ? 'check' : 'content_copy'}
      </span>
    </span>
  );
}
