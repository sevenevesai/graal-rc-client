import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ToolId } from '../../app/tools';
import { useStableCallback } from '../../lib/use-stable-callback';
import { loadCompletedTutorials, saveCompletedTutorials } from './tutorial-progress';
import { TUTORIALS, type Tutorial, type TutorialStep } from './tutorials';

interface TutorialContextValue {
  readonly tutorial: Tutorial | null;
  readonly step: TutorialStep | null;
  readonly stepIndex: number;
  readonly completed: readonly string[];
  readonly start: (id: string) => void;
  readonly next: () => void;
  readonly previous: () => void;
  readonly skip: () => void;
  readonly markIncomplete: (id: string) => void;
  /** Tell the tutorial that the user, not a step's own action, opened a tool. */
  readonly notifyToolOpened: (tool: ToolId) => void;
  readonly isListOpen: boolean;
  readonly setListOpen: (open: boolean) => void;
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

/** Lets a click target render after the previous step's action, such as a dialog opening. */
const CLICK_DELAY_MS = 150;

export function useTutorial(): TutorialContextValue {
  const context = useContext(TutorialContext);
  if (!context) throw new Error('useTutorial needs a TutorialProvider above it');
  return context;
}

interface TutorialProviderProps {
  readonly onNavigateTool: (tool: ToolId) => void;
  readonly children: ReactNode;
}

export function TutorialProvider({ onNavigateTool, children }: TutorialProviderProps) {
  const [active, setActive] = useState<{ tutorial: Tutorial; stepIndex: number } | null>(null);
  const [completed, setCompleted] = useState<readonly string[]>(loadCompletedTutorials);
  const [isListOpen, setListOpen] = useState(false);
  const step = active?.tutorial.steps[active.stepIndex] ?? null;

  const changeCompleted = (ids: readonly string[]) => {
    setCompleted(ids);
    saveCompletedTutorials(ids);
  };

  const navigate = useStableCallback(onNavigateTool);
  useEffect(() => {
    const action = step?.action;
    if (action?.type === 'navigateTool') navigate(action.tool);
    if (action?.type !== 'click') return;
    const timer = setTimeout(
      () => document.querySelector<HTMLElement>(action.selector)?.click(),
      CLICK_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [step, navigate]);

  const start = useStableCallback((id: string) => {
    const tutorial = TUTORIALS.find((candidate) => candidate.id === id);
    if (tutorial) setActive({ tutorial, stepIndex: 0 });
  });
  const skip = useStableCallback(() => setActive(null));
  const next = useStableCallback(() => {
    if (!active) return;
    const { tutorial, stepIndex } = active;
    if (stepIndex < tutorial.steps.length - 1) {
      setActive({ tutorial, stepIndex: stepIndex + 1 });
      return;
    }
    setActive(null);
    if (!completed.includes(tutorial.id)) changeCompleted([...completed, tutorial.id]);
  });
  const previous = useStableCallback(() => {
    if (active && active.stepIndex > 0) setActive({ ...active, stepIndex: active.stepIndex - 1 });
  });
  const markIncomplete = useStableCallback((id: string) =>
    changeCompleted(completed.filter((completedId) => completedId !== id)),
  );
  const notifyToolOpened = useStableCallback((tool: ToolId) => {
    if (step?.advanceOnTool === tool) next();
  });

  const value = useMemo(
    () => ({
      tutorial: active?.tutorial ?? null,
      step,
      stepIndex: active?.stepIndex ?? 0,
      completed,
      start,
      next,
      previous,
      skip,
      markIncomplete,
      notifyToolOpened,
      isListOpen,
      setListOpen,
    }),
    [
      active,
      step,
      completed,
      isListOpen,
      start,
      next,
      previous,
      skip,
      markIncomplete,
      notifyToolOpened,
    ],
  );
  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}
