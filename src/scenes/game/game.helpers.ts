import { getPokemonStrength } from '../../core/data/pokemon.helpers';
import { pokemonData } from '../../core/data/pokemon.model';
import type { Player } from '../../core/player';

export function calculateBoardStrength(player: Player): number {
  const totalStrength = player.deployed
    .map((pokemon) => getPokemonStrength(pokemonData[pokemon.name]))
    .reduce((a, b) => a + b, 0);
  const totalSynergyTiers = player.synergies.reduce(
    (total, { tier }) => total + 2 ** (tier - 1),
    0
  );

  return totalStrength + totalSynergyTiers;
}
