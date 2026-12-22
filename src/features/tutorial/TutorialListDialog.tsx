import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTutorial } from './TutorialContext';
import { TUTORIALS, type Tutorial } from './tutorials';

/** Choose a tutorial. Rendered while the tutorial context has the list open. */
export function TutorialListDialog() {
  const { isListOpen, setListOpen, completed, start, markIncomplete } = useTutorial();

  useEffect(() => {
    if (!isListOpen) return;
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setListOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isListOpen, setListOpen]);

  if (!isListOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50"
      onClick={() => setListOpen(false)}
    >
      <div
        className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden border border-gray-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
              <span className="material-icons-round text-primary text-xl">school</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-800 dark:text-slate-200">Tutorials</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Learn how to use RC effectively
              </p>
            </div>
          </div>
          <button
            onClick={() => setListOpen(false)}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-400 dark:text-slate-500 transition-colors"
            title="Close"
          >
            <span className="material-icons-round text-xl">close</span>
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          {TUTORIALS.map((tutorial) => (
            <TutorialCard
              key={tutorial.id}
              tutorial={tutorial}
              isCompleted={completed.includes(tutorial.id)}
              onStart={() => {
                start(tutorial.id);
                setListOpen(false);
              }}
              onReset={() => markIncomplete(tutorial.id)}
            />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function TutorialCard({
  tutorial,
  isCompleted,
  onStart,
  onReset,
}: {
  tutorial: Tutorial;
  isCompleted: boolean;
  onStart: () => void;
  onReset: () => void;
}) {
  return (
    <div
      className="flex items-start gap-3 border border-gray-200 dark:border-slate-700 rounded-xl p-4 hover:border-primary/50 dark:hover:border-primary/50 transition-colors cursor-pointer group"
      onClick={onStart}
    >
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
          isCompleted ? 'bg-green-100 dark:bg-green-900/30' : 'bg-gray-100 dark:bg-slate-700'
        }`}
      >
        <span
          className={`material-icons-round text-xl ${
            isCompleted
              ? 'text-green-600 dark:text-green-400'
              : 'text-gray-500 dark:text-slate-400 group-hover:text-primary transition-colors'
          }`}
        >
          {isCompleted ? 'check_circle' : tutorial.icon}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <h4 className="font-medium text-gray-800 dark:text-slate-200 text-sm">
            {tutorial.title}
          </h4>
          {isCompleted && (
            <span className="text-[10px] font-medium text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 rounded-full">
              Completed
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
          {tutorial.description}
        </p>
        <div className="flex items-center gap-3 mt-2 text-[10px] text-gray-400 dark:text-slate-500">
          <span>{tutorial.steps.length} steps</span>
          {isCompleted && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onReset();
              }}
              className="hover:text-primary transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>
      <span className="material-icons-round text-gray-300 dark:text-slate-600 group-hover:text-primary transition-colors text-xl shrink-0 mt-1">
        {isCompleted ? 'replay' : 'play_circle'}
      </span>
    </div>
  );
}
