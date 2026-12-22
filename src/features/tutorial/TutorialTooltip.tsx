import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { placeTooltip, TOOLTIP_WIDTH_PX, type Rect } from './tooltip-position';
import type { TutorialStep } from './tutorials';

interface TutorialTooltipProps {
  readonly step: TutorialStep;
  readonly stepIndex: number;
  readonly stepCount: number;
  /** The highlighted area; null centers the tooltip. */
  readonly spotlight: Rect | null;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onSkip: () => void;
}

const CENTERED: CSSProperties = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };

export function TutorialTooltip({
  step,
  stepIndex,
  stepCount,
  spotlight,
  onNext,
  onPrevious,
  onSkip,
}: TutorialTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties>(CENTERED);

  // The height depends on the step's text, so it is measured before the browser paints.
  useLayoutEffect(() => {
    if (!spotlight || !ref.current) {
      setPosition(CENTERED);
      return;
    }
    const size = { width: TOOLTIP_WIDTH_PX, height: ref.current.offsetHeight };
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    setPosition(placeTooltip(spotlight, size, viewport, step.placement));
  }, [spotlight, step]);

  return (
    <div
      ref={ref}
      className="fixed z-[10001] bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-gray-200 dark:border-slate-700 overflow-hidden"
      style={{ ...position, width: TOOLTIP_WIDTH_PX }}
    >
      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-gray-500 dark:text-slate-400">
            Step {stepIndex + 1} of {stepCount}
          </span>
          <button
            onClick={onSkip}
            className="text-xs text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 transition-colors"
          >
            Skip tutorial
          </button>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: stepCount }, (_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                i <= stepIndex ? 'bg-primary' : 'bg-gray-200 dark:bg-slate-600'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="px-4 py-3">
        <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-1.5">{step.title}</h4>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {step.description}
        </p>
      </div>

      <div className="px-4 py-3 border-t border-gray-100 dark:border-slate-700 flex justify-between items-center">
        <button
          onClick={onPrevious}
          disabled={stepIndex === 0}
          className="px-3 py-1.5 text-sm text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          Back
        </button>
        <button
          onClick={onNext}
          className="px-4 py-1.5 text-sm bg-primary text-white rounded-lg hover:brightness-110 transition-all font-medium"
        >
          {stepIndex === stepCount - 1 ? 'Finish' : 'Next'}
        </button>
      </div>
    </div>
  );
}
