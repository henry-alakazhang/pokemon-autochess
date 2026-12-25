import { getPokemonStrength } from '../../core/data/pokemon.helpers';
import { pokemonData } from '../../core/data/pokemon.model';
import type { Player } from '../../core/player';
import { BOARD_WIDTH } from '../../core/player';
import { Coords } from './combat/combat.helpers';

export { BOARD_WIDTH };

// fixme: scale this off the canvas size
/** X-coordinate of the center of the grid */
export const GRID_X = 450;
/** Y-coordinate of the center of the grid */
export const GRID_Y = 300;
export const CELL_WIDTH = 70;

/**
 * Returns the graphical x and y coordinates for a spot in the mainboard
 * The x/y is offset to the center of the grid
 */
export function getCoordinatesForMainboard({ x, y }: Coords): Coords {
  return {
    x: GRID_X + (x - BOARD_WIDTH / 2 + 0.5) * CELL_WIDTH,
    y: GRID_Y + (y - BOARD_WIDTH / 2 + 0.5) * CELL_WIDTH,
  };
}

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
