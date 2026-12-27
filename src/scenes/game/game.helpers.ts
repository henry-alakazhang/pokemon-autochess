import { getPokemonStrength } from '../../core/data/pokemon.helpers';
import { pokemonData } from '../../core/data/pokemon.model';
import type { Player } from '../../core/player';
import { BENCH_SIZE, BOARD_WIDTH } from '../../core/board-size';
import { Coords } from './combat/combat.helpers';

export { BOARD_WIDTH };

/*
 * Canvas layout, in canvas pixels:
 *
 *   left column | mainboard
 *   left column | sideboard
 *
 * The left column is kept free for augments, items and bonus slots.
 * The sideboard's 8 slots are as wide as the mainboard's 6 columns.
 */
export const CELL_WIDTH = 64;
export const BENCH_CELL_WIDTH = (CELL_WIDTH * BOARD_WIDTH) / BENCH_SIZE;
export const BENCH_CELL_HEIGHT = CELL_WIDTH - 8;

const MARGIN = 14;
/** Extra room above the mainboard, for sprites and bars that stick out of the top row */
const TOP_MARGIN = 20;
const BOX_GAP = 26;
const GRID_SIZE = CELL_WIDTH * BOARD_WIDTH;
export const LEFT_COLUMN = {
  left: MARGIN,
  top: TOP_MARGIN,
  width: 120,
  height: GRID_SIZE + BOX_GAP + BENCH_CELL_HEIGHT,
};
const GRID_LEFT = LEFT_COLUMN.left + LEFT_COLUMN.width + 16;
/** X-coordinate of the center of the grid */
export const GRID_X = GRID_LEFT + GRID_SIZE / 2;
/** Y-coordinate of the center of the grid */
export const GRID_Y = TOP_MARGIN + GRID_SIZE / 2;
/** X-coordinate of the center of the sideboard */
export const SIDEBOARD_X = GRID_X;
/** Y-coordinate of the center of the sideboard */
export const SIDEBOARD_Y =
  TOP_MARGIN + GRID_SIZE + BOX_GAP + BENCH_CELL_HEIGHT / 2;
export const CANVAS_WIDTH = GRID_LEFT + GRID_SIZE + MARGIN;
export const CANVAS_HEIGHT = SIDEBOARD_Y + BENCH_CELL_HEIGHT / 2 + MARGIN;

/**
 * Pokemon stand near the bottom of their sprite frame, so sprites are drawn a little above
 * the middle of their cell. On the sideboard this also puts the frame's bottom on the slot's.
 */
export const SPRITE_OFFSET_Y = -4;

/**
 * Returns the graphical x and y coordinates for a spot in the mainboard
 * The x/y is offset to the center of the grid
 */
export function getCoordinatesForMainboard({ x, y }: Coords): Coords {
  return {
    x: GRID_X + (x - BOARD_WIDTH / 2 + 0.5) * CELL_WIDTH,
    y: GRID_Y + (y - BOARD_WIDTH / 2 + 0.5) * CELL_WIDTH + SPRITE_OFFSET_Y,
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
