import { describe, expect, test } from '@jest/globals';
import { PokemonObject } from '../../objects/pokemon.object';
import { describeDamage, getMoveDamage, MoveDamage } from './move.model';

const user = {
  basePokemon: { stage: 3, attack: 200, specAttack: 50 },
} as PokemonObject;
const scaling: MoveDamage = { stat: 'attack', ratio: 1.5 };
const withFlat: MoveDamage = { ...scaling, flat: [0, 20, 40] };

describe('move damage', () => {
  test('scales with the stat, plus the flat part for the current stage', () => {
    expect(getMoveDamage(user, scaling)).toBe(300);
    expect(getMoveDamage(user, withFlat)).toBe(340);
  });

  test('describes the scaling and the flat part', () => {
    expect(describeDamage(scaling)).toBe('150% Attack');
    expect(describeDamage(withFlat)).toBe('150% Attack + 0/20/40');
    expect(describeDamage(withFlat, 0.5)).toBe('75% Attack + 0/10/20');
  });
});
