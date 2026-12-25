import { Pokemon, PokemonName } from '../../core/pokemon.model';
import { getRandomInArray, getRandomIndex } from '../../helpers';
import { DEFAULT_SHOP_POOL } from './game.helpers';

/**
 * A pool of buyable units which forms a shop.
 */
export class ShopPool {
  /**
   * Arrays containing scaled rates of different Pokemon tiers at each player level.
   * Each "rate" is an array of all the possibilities, with amounts based on likelihood.
   * This makes it trivial to pick a random tier for a given level.
   *
   * eg. `[1, 2]` would give 50% chance of tier 1 and 50% of tier 2
   */
  readonly rates: Pokemon['tier'][][] = [];

  /**
   * Arrays containing all the Pokemon in a given tier pool.
   * Similar to rates, this structure makes it trivial to pick a random Pokemon
   * while scaling the rates based on the amount remaining in the pool
   *
   * eg. `[litwick, fletchling, fletchling]` would have
   * 1/3 chance of litwick and 2/3 chance of fletchling
   */
  readonly pools: {
    [tier in Pokemon['tier']]: PokemonName[];
  } = { 1: [], 2: [], 3: [], 4: [], 5: [] };

  constructor(
    rates: [0, number, number, number, number, number][],
    // these are only used by tests to replace imports
    pokemonList: PokemonName[],
    readonly pokemonData: { [k in PokemonName]: Pokemon },
    poolSizes = DEFAULT_SHOP_POOL
  ) {
    rates.forEach((shopOdds, /* index, which is */ level) => {
      this.rates[level] = [];
      shopOdds.forEach((chance, /* index, which is */ tier) => {
        // generate an array with that many elements
        const arr = Array(chance).fill(tier);
        // and append it to the existing rates
        this.rates[level].push(...arr);
      });
    });

    pokemonList.forEach((pokemon) => {
      this.pools[this.pokemonData[pokemon].tier].push(
        ...Array(poolSizes[this.pokemonData[pokemon].tier]).fill(pokemon)
      );
    });
  }

  reroll(
    player: { level: number },
    currentShop: (PokemonName | undefined)[] = Array(5).fill(undefined)
  ) {
    // return the original Pokemon to the shop (if applicable)
    currentShop.forEach((pokemon) => {
      if (pokemon !== undefined) {
        this.returnToShop(pokemon);
      }
    });

    const newShop: (PokemonName | undefined)[] = [];
    for (let i = 0; i < currentShop.length; i++) {
      if (
        this.rates[player.level].every(
          (availableTier) => this.pools[availableTier].length === 0
        )
      ) {
        // if every available tier for this player level is used up,
        // insert an empty element into the array
        newShop.push(undefined);
        continue;
      }

      let tier = getRandomInArray(this.rates[player.level]);
      while (this.pools[tier].length === 0) {
        // if the tier is already drained, pick a different one
        tier = getRandomInArray(this.rates[player.level]);
      }

      const pool = this.pools[tier];
      const pickIndex = getRandomIndex(pool);
      // swap the picked Pokemon to the end of the pool, them remove it.
      // the swap lets us remove in O(1) constant time.
      [pool[pickIndex], pool[pool.length - 1]] = [
        pool[pool.length - 1],
        pool[pickIndex],
      ];
      const pick = pool.pop()!;

      // take the pokemon out of the pool
      newShop.push(pick);
    }
    return newShop;
  }

  returnToShop(name: PokemonName) {
    const pokemon = this.pokemonData[name];
    // return more copies for evolved Pokemon
    const totalCopies = pokemon.stage === 1 ? 1 : pokemon.stage === 2 ? 3 : 9;
    // shove that many copies into the list of pokemon at that tier
    this.pools[pokemon.tier].push(...Array(totalCopies).fill(pokemon.base));
  }
}
