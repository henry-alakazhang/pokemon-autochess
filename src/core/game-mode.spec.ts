import { describe, expect, test } from '@jest/globals';
import { DEFAULT_LEVELS } from './game-mode';

describe('game modes', () => {
  describe('level shop odds', () => {
    DEFAULT_LEVELS.forEach(({ shopOdds }, level) => {
      test(`default odds at level ${level} should sum to 100%`, () => {
        expect(shopOdds.reduce((acc, curr) => acc + curr, 0)).toBe(100);
      });
    });
  });

  test('every level should give a team slot, a bonus slot or a PokeMart', () => {
    DEFAULT_LEVELS.slice(1).forEach((level, i) => {
      const previous = DEFAULT_LEVELS[i];
      const newSlot =
        level.teamSize > previous.teamSize ||
        (level.bonusSlots ?? 0) > (previous.bonusSlots ?? 0);
      expect(!!level.itemShop).toBe(!newSlot);
    });
  });
});
