import type { Baddy, Chest, LevelData, Link, NpcData, Sign } from './types';

export interface EntityByKind {
  link: Link;
  sign: Sign;
  npc: NpcData;
  chest: Chest;
  baddy: Baddy;
}
export type EntityKind = keyof EntityByKind;
export type Entity = EntityByKind[EntityKind];

/** Position of an entity in its level's list for that kind. */
export interface EntityRef {
  kind: EntityKind;
  index: number;
}

const LISTS: { [K in EntityKind]: (level: LevelData) => EntityByKind[K][] } = {
  link: (level) => level.links,
  sign: (level) => level.signs,
  npc: (level) => level.npcs,
  chest: (level) => level.chests,
  baddy: (level) => level.baddies,
};

export function entitiesOf<K extends EntityKind>(level: LevelData, kind: K): EntityByKind[K][] {
  return LISTS[kind](level);
}

export function entityAt(level: LevelData, ref: EntityRef): Entity | undefined {
  return entitiesOf(level, ref.kind)[ref.index];
}

export function addEntity<K extends EntityKind>(
  level: LevelData,
  kind: K,
  entity: EntityByKind[K],
): EntityRef {
  return { kind, index: entitiesOf(level, kind).push(entity) - 1 };
}

export function duplicateEntity(level: LevelData, ref: EntityRef): EntityRef {
  const list: Entity[] = entitiesOf(level, ref.kind);
  return { kind: ref.kind, index: list.push(structuredClone(list[ref.index])) - 1 };
}

export function moveEntity(level: LevelData, ref: EntityRef, x: number, y: number): void {
  const list: Entity[] = entitiesOf(level, ref.kind);
  list[ref.index] = { ...list[ref.index], x, y };
}

export function removeEntity(level: LevelData, ref: EntityRef): void {
  entitiesOf(level, ref.kind).splice(ref.index, 1);
}

export function countEntities(level: LevelData): number {
  return (
    level.links.length +
    level.signs.length +
    level.npcs.length +
    level.chests.length +
    level.baddies.length
  );
}

export function isSameEntity(a: EntityRef, b: EntityRef): boolean {
  return a.kind === b.kind && a.index === b.index;
}

/** What a newly added entity contains, before the user edits it. */
export const NEW_ENTITY = {
  link: (x: number, y: number): Link => ({
    dest: 'unknown.nw',
    x,
    y,
    width: 2,
    height: 2,
    destx: 'playerx',
    desty: 'playery',
  }),
  sign: (x: number, y: number): Sign => ({ x, y, text: '' }),
  npc: (x: number, y: number): NpcData => ({ image: '', x, y, script: '' }),
};
export type AddableEntityKind = keyof typeof NEW_ENTITY;
