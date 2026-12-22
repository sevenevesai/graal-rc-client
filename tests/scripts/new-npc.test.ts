import { describe, expect, it } from 'vitest';
import { CUSTOM_TYPE, EMPTY_NPC_FORM, toNewNpc } from '../../src/features/scripts/new-npc';

describe('toNewNpc', () => {
  it('fills in defaults', () => {
    expect(toNewNpc({ ...EMPTY_NPC_FORM, name: ' shop ', level: ' ', x: '', y: 'abc' })).toEqual({
      name: 'shop',
      id: -1,
      type: 'OBJECT',
      scripter: '',
      level: 'onlinestartlocal.nw',
      x: 30,
      y: 30,
    });
  });

  it('accepts a position at zero and half tiles', () => {
    expect(toNewNpc({ ...EMPTY_NPC_FORM, x: '0', y: '12.5' })).toMatchObject({ x: 0, y: 12.5 });
  });

  it('uses the manual id only when asked to, and falls back to an automatic one', () => {
    const form = { ...EMPTY_NPC_FORM, manualId: '1200' };
    expect(toNewNpc(form).id).toBe(-1);
    expect(toNewNpc({ ...form, useAutoId: false }).id).toBe(1200);
    expect(toNewNpc({ ...form, useAutoId: false, manualId: '' }).id).toBe(-1);
  });

  it('uses the custom type, or the default when it is blank', () => {
    const form = { ...EMPTY_NPC_FORM, type: CUSTOM_TYPE };
    expect(toNewNpc({ ...form, customType: ' SHOP ' }).type).toBe('SHOP');
    expect(toNewNpc({ ...form, customType: ' ' }).type).toBe('OBJECT');
  });
});
