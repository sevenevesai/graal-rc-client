import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTutorial } from './TutorialContext';
import { TutorialTooltip } from './TutorialTooltip';
import { useElementRect } from './use-element-rect';

const DEFAULT_SPOTLIGHT_PADDING_PX = 8;

/** The running tutorial: a highlight around the step's target and its explanation. */
export function TutorialOverlay() {
  const { tutorial, step, stepIndex, next, previous, skip } = useTutorial();
  const target = useElementRect(step?.target);

  useEffect(() => {
    if (!tutorial) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skip();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') previous();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [tutorial, skip, next, previous]);

  if (!tutorial || !step) return null;

  const padding = step.spotlightPaddingPx ?? DEFAULT_SPOTLIGHT_PADDING_PX;
  const spotlight = target && {
    top: target.top - padding,
    left: target.left - padding,
    right: target.right + padding,
    bottom: target.bottom + padding,
  };

  return createPortal(
    <>
      {spotlight ? (
        <div
          className="fixed z-[10000] rounded-lg pointer-events-none"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.right - spotlight.left,
            height: spotlight.bottom - spotlight.top,
            // Dims everything but the target, which stays clickable.
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.6)',
            transition: 'top 0.3s ease, left 0.3s ease, width 0.3s ease, height 0.3s ease',
          }}
        />
      ) : (
        <div className="fixed inset-0 z-[10000] bg-black/60" />
      )}
      <TutorialTooltip
        step={step}
        stepIndex={stepIndex}
        stepCount={tutorial.steps.length}
        spotlight={spotlight}
        onNext={next}
        onPrevious={previous}
        onSkip={skip}
      />
    </>,
    document.body,
  );
}
