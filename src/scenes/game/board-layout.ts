import { BENCH_SIZE, BOARD_WIDTH } from '../../core/board-size';
import type { Coords } from './combat/combat.helpers';

/*
 * Canvas layout, in canvas pixels:
 *
 *   gap | mainboard | gap
 *   sideboard (full width)
 *
 * The gaps beside the mainboard are one cell wide: bonus slots on the left, items on the right.
 */
export const CELL_WIDTH = 64;

/** Thickness of a box's frame, which is drawn outside its cells */
const FRAME = 8;
const MARGIN = 14;
/** Extra room above the mainboard, for sprites and bars that stick out of the top row */
const TOP_MARGIN = 20;
const BOX_GAP = 26;
const GRID_SIZE = CELL_WIDTH * BOARD_WIDTH;
const SIDEBOARD_WIDTH = CELL_WIDTH * BENCH_SIZE;
const GRID_LEFT = MARGIN + (SIDEBOARD_WIDTH - GRID_SIZE) / 2;
/** X-coordinate of the center of the grid */
export const GRID_X = GRID_LEFT + GRID_SIZE / 2;
/** Y-coordinate of the center of the grid */
export const GRID_Y = TOP_MARGIN + GRID_SIZE / 2;
/** X-coordinate of the center of the sideboard */
export const SIDEBOARD_X = MARGIN + SIDEBOARD_WIDTH / 2;
/** Y-coordinate of the center of the sideboard */
export const SIDEBOARD_Y = TOP_MARGIN + GRID_SIZE + BOX_GAP + CELL_WIDTH / 2;
export const CANVAS_WIDTH = MARGIN + SIDEBOARD_WIDTH + MARGIN;
/** Leaves the same gap under the sideboard's frame as there is above it */
export const CANVAS_HEIGHT = SIDEBOARD_Y + CELL_WIDTH / 2 + BOX_GAP - FRAME;

/** What shows of the left gap, as the mainboard's frame covers its inner edge */
export const LEFT_GAP = {
  left: MARGIN,
  top: TOP_MARGIN,
  width: GRID_LEFT - FRAME - MARGIN,
  height: GRID_SIZE,
};

/** Bonus slots, from the bottom up. Neighbours share the frame between them. */
export const BONUS_SLOTS = [0, 1].map((i) => ({
  x: MARGIN + CELL_WIDTH / 2,
  y: TOP_MARGIN + GRID_SIZE - CELL_WIDTH / 2 - i * (CELL_WIDTH + FRAME),
}));

const ITEM_TRAY_HEIGHT = 168;
export const ITEM_TRAY = {
  left: GRID_LEFT + GRID_SIZE + FRAME,
  top: TOP_MARGIN + GRID_SIZE - ITEM_TRAY_HEIGHT,
  width: LEFT_GAP.width,
  height: ITEM_TRAY_HEIGHT,
};

/**
 * Pokemon stand near the bottom of their sprite frame, so sprites are drawn a little above
 * the middle of their cell.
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
