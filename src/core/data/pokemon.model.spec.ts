import { describe, expect, test } from '@jest/globals';
import { buyablePokemon, pokemonData } from './pokemon.model';

describe('pokemonData', () => {
  test.each(buyablePokemon.filter((name) => pokemonData[name].evolution))(
    '%s should double its HP and attacks with each evolution',
    (name) => {
      let pokemon = pokemonData[name];
      for (const stage of [2, 3]) {
        const evolved = pokemonData[pokemon.evolution!];
        expect(evolved.stage).toBe(stage);
        expect(evolved.maxHP).toBe(pokemon.maxHP * 2);
        expect(evolved.attack).toBe(pokemon.attack * 2);
        expect(evolved.specAttack).toBe(pokemon.specAttack * 2);
        pokemon = evolved;
      }
    }
  );
});
