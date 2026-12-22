/** Ids of the player properties this client decodes. Ids run from 0 to 86. */
export const PlayerProperty = {
  NICKNAME: 0,
  MAX_POWER: 1,
  CURRENT_POWER: 2,
  ARROWS: 4,
  BOMBS: 5,
  GLOVE_POWER: 6,
  SWORD: 8,
  SHIELD: 9,
  ANIMATION: 10,
  HEAD_IMAGE: 11,
  BODY_IMAGE: 12,
  COLORS: 13,
  STATUS: 18,
  CURRENT_LEVEL: 20,
  GUILD_NAME: 23,
  GUILD_NICK: 24,
} as const;

export const MAX_PLAYER_PROPERTY_ID = 86;

export type SkippedPropertyType = 'byte' | 'int16' | 'int40' | 'string';

const range = (first: number, last: number): number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

const INT16_PROPERTIES = new Set([19, 21, 29, ...range(55, 73), 77, 78, 79]);
/** Rupees, kills and deaths. */
const INT40_PROPERTIES = new Set([3, 32, 33]);
const STRING_PROPERTIES = new Set([
  ...[26, 34, 35, 38, 39, 40, 44],
  ...range(46, 54),
  ...[74, 75],
  ...range(82, 86),
]);

/**
 * How many bytes a property outside `PlayerProperty` takes. Properties carry no length, so a wrong
 * type here shifts every property that follows.
 */
export function skippedPropertyType(id: number): SkippedPropertyType {
  if (INT16_PROPERTIES.has(id)) return 'int16';
  if (INT40_PROPERTIES.has(id)) return 'int40';
  if (STRING_PROPERTIES.has(id)) return 'string';
  return 'byte';
}
