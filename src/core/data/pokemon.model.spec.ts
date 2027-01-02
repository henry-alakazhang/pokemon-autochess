import { describe, expect, test } from '@jest/globals';
import { buyablePokemon, pokemonData } from './pokemon.model';

describe('pokemonData', () => {
  test.each(buyablePokemon.filter((name) => pokemonData[name].evolution))(
    '%s should get 1.8x HP and 1.5x attacks with each evolution',
    (name) => {
      let pokemon = pokemonData[name];
      for (const stage of [2, 3]) {
        const evolved = pokemonData[pokemon.evolution!];
        expect(evolved.stage).toBe(stage);
        expect(evolved.maxHP / pokemon.maxHP).toBeCloseTo(1.8, 1);
        expect(evolved.attack / pokemon.attack).toBeCloseTo(1.5, 1);
        expect(evolved.specAttack / pokemon.specAttack).toBeCloseTo(1.5, 1);
        pokemon = evolved;
      }
    }
  );
});
