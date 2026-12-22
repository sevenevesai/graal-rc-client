import { describe, expect, it, vi } from 'vitest';
import { playerMenuItems } from '../../src/features/players/player-menu';

const actions = () => ({
  open: vi.fn(),
  sendNotice: vi.fn(),
  disconnect: vi.fn(),
  updateLevel: vi.fn(),
});
const PLAYER = { id: 5, account: 'player1', nickname: 'Player', level: 'town.nw' };

describe('playerMenuItems', () => {
  it('offers only messages for the NPC-Server', () => {
    const items = playerMenuItems({ ...PLAYER, account: '(npcserver)' }, actions());
    expect(items.map((item) => item.id)).toEqual(['pm']);
  });

  it('disables Update Level when the level is not known', () => {
    const isDisabled = (level: string) =>
      playerMenuItems({ ...PLAYER, level }, actions()).find((item) => item.id === 'update-level')
        ?.disabled;
    expect(isDisabled('town.nw')).toBe(false);
    expect(isDisabled(' ')).toBe(true);
    expect(isDisabled('Unknown')).toBe(true);
  });
});
