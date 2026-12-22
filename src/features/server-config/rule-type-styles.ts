import type { RuleType } from './folder-config';

interface RuleTypeStyle {
  /** One-letter badge. */
  letter: string;
  text: string;
  background: string;
}

export const RULE_TYPE_STYLES: Readonly<Record<RuleType, RuleTypeStyle>> = {
  level: { letter: 'L', text: 'text-info', background: 'bg-info/20' },
  file: {
    letter: 'F',
    text: 'text-emerald-600 dark:text-emerald-400',
    background: 'bg-emerald-100 dark:bg-emerald-900/50',
  },
  body: { letter: 'B', text: 'text-warning', background: 'bg-warning/20' },
  head: {
    letter: 'H',
    text: 'text-purple-600 dark:text-purple-400',
    background: 'bg-purple-100 dark:bg-purple-900/50',
  },
};
