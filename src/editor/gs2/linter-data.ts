/** Name sets the linter checks against, derived from the dataset. */
import { EVENTS } from './events';
import { ALL_FUNCTIONS } from './dataset';

/** Lowercase names of every function that has a signature. */
export const FUNCTIONS_SET = new Set(ALL_FUNCTIONS.map((f) => f.name.toLowerCase()));

/** Operators spelled as words (`"a" SPC (expr)`) that would otherwise read as calls. */
export const GS2_OPERATOR_WORDS = new Set(['spc', 'nl', 'tab']);

/** Canonical event names with their documented casing. */
export const KNOWN_EVENTS = new Set(EVENTS.map((e) => e.name));

/** Pre-GS2 `if (created)` style event names, lowercase. */
export const DEPRECATED_GS1_EVENTS = new Set([
  'created',
  'playerenters',
  'playerleaves',
  'timeout',
  'actionserver',
  'playertouchsme',
  'playerchats',
  'playerdied',
]);

/** Legacy GS1 helpers (lowercase) mapped to their replacement. */
export const DEPRECATED_FUNCTIONS = new Map([
  ['putnpc', 'putnpc2'],
  ['getletters', 'substring'],
  ['getstring', 'tokenize'],
]);
