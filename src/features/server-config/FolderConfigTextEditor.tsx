import { useState, type CSSProperties, type ReactNode } from 'react';
import { parseRule } from './folder-config';
import { RULE_TYPE_STYLES } from './rule-type-styles';

const LINE_HEIGHT_PX = 20;
const VERTICAL_PADDING_PX = 16;

/** The three layers only line up while they share every text metric. */
const TEXT_STYLE: CSSProperties = {
  fontFamily:
    'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
  fontSize: '13px',
  lineHeight: `${LINE_HEIGHT_PX}px`,
};

interface FolderConfigTextEditorProps {
  text: string;
  onChange: (text: string) => void;
}

/** A transparent textarea over highlighted text, with line numbers that follow its scrolling. */
export function FolderConfigTextEditor({ text, onChange }: FolderConfigTextEditorProps) {
  const [scrollTop, setScrollTop] = useState(0);
  const lines = text.split('\n');

  return (
    <div className="flex-1 flex overflow-hidden bg-background-light dark:bg-background-dark">
      <div className="w-12 bg-gray-100 dark:bg-slate-800/80 border-r border-theme-border flex-shrink-0 overflow-hidden relative">
        <div
          className="absolute top-0 left-0 right-0 pt-2 pb-4 px-2 text-right text-gray-400 dark:text-slate-600 select-none"
          style={{ ...TEXT_STYLE, transform: `translateY(-${scrollTop}px)` }}
        >
          {lines.map((_, index) => (
            <div key={index}>{index + 1}</div>
          ))}
        </div>
      </div>

      <div
        className="flex-1 relative overflow-auto"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        <div
          className="absolute top-0 left-0 pt-2 pb-4 px-3 whitespace-pre pointer-events-none select-none"
          style={TEXT_STYLE}
          aria-hidden="true"
        >
          {lines.map((line, index) => (
            <div key={index}>{highlightLine(line)}</div>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => onChange(e.target.value)}
          className="relative w-full pt-2 pb-4 px-3 bg-transparent text-transparent caret-gray-800 dark:caret-white resize-none focus:outline-none whitespace-pre overflow-hidden"
          style={{
            ...TEXT_STYLE,
            height: `${(lines.length + 1) * LINE_HEIGHT_PX + VERTICAL_PADDING_PX}px`,
            minHeight: '100%',
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      </div>
    </div>
  );
}

function highlightLine(line: string): ReactNode {
  // An empty div has no height, so blank lines hold a zero-width space.
  if (!line.trim()) return '\u200B';
  if (line.trimStart().startsWith('#')) {
    return <span className="text-gray-400 dark:text-slate-500 italic">{line}</span>;
  }
  const rule = parseRule(line);
  if (!rule) return <span className="text-theme-text">{line}</span>;

  const typeEnd = line.search(/\S/) + rule.type.length;
  return (
    <>
      <span className={RULE_TYPE_STYLES[rule.type].text}>{line.slice(0, typeEnd)}</span>
      <span className="text-warning">{line.slice(typeEnd)}</span>
    </>
  );
}
