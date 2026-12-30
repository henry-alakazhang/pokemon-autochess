import { Pokemon, pokemonData } from './pokemon.model';

/**
 * Returns the approximate strength of a Pokemon, for AI logic
 *
 * The math uses `stage * 2.5 + tier`, which looks approximately like this:
 *
 * ```
 *       5   4    3    2   1
 *  3 | 12.| 11.| 10.| 9.| 8.|
 *  2 | 10 | 9  | 8  | 7 | 6 |
 *  1 | 7. | 6. | 5. | 4.| 3.|
 * ```
 *
 * This is pretty close to how most people rate units in a vacuum (for TFT at least)
 */
export function getPokemonStrength(p: Pokemon) {
  return p.stage * 2.5 + p.tier;
}

/**
 * Returns the stat a Pokemon shares from a bonus slot.
 *
 * Currently just the highest stat.
 * Uses tier 1 base stats to calculate because attack scales with evolution.
 */
export function getBonusStat({ base }: Pokemon) {
  const { specAttack, attack, defense, specDefense, speed } = pokemonData[base];
  const stats = { specAttack, attack, defense, specDefense, speed };
  return (Object.keys(stats) as (keyof typeof stats)[]).reduce((best, stat) =>
    stats[stat] > stats[best] ? stat : best
  );
}
