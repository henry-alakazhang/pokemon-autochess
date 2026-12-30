import { describe, expect, test } from '@jest/globals';
import { getBonusStat } from './pokemon.helpers';
import { pokemonData } from './pokemon.model';

describe('getBonusStat', () => {
  test('should match the stat that the Wall synergy boosts, at every stage', () => {
    const walls = Object.values(pokemonData).filter((pokemon) =>
      pokemon.categories.includes('wall')
    );
    expect(walls.length).toBeGreaterThan(0);
    for (const wall of walls) {
      expect([wall.name, getBonusStat(wall)]).toEqual([
        wall.name,
        wall.defense > wall.specDefense ? 'defense' : 'specDefense',
      ]);
    }
  });
});
