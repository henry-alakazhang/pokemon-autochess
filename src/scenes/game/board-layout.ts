import {
  BENCH_SIZE,
  BOARD_WIDTH,
  MAX_BONUS_SLOTS,
} from '../../core/board-size';
import type { Coords } from './combat/combat.helpers';

/*
 * Canvas layout, in canvas pixels. The canvas covers the whole UI, so Pokemon can be dragged
 * anywhere, but only the board area has anything in it otherwise:
 *
 *   header
 *   synergies | board area | sidebar
 *   shop
 *
 * Board area:
 *
 *   gap | mainboard | gap
 *   sideboard (full width)
 *
 * The gaps beside the mainboard are one cell wide: bonus slots on the left, items on the right.
 */
export const CELL_WIDTH = 64;

export const CANVAS_WIDTH = 1000;
export const HEADER_HEIGHT = 32;
const SHOP_HEIGHT = 126;

/** Thickness of a box's frame, which is drawn outside its cells */
const FRAME = 8;
const MARGIN = 14;
/** Extra room above the mainboard, for sprites and bars that stick out of the top row */
const TOP_MARGIN = 20;
const BOX_GAP = 26;
const GRID_SIZE = CELL_WIDTH * BOARD_WIDTH;
const SIDEBOARD_WIDTH = CELL_WIDTH * BENCH_SIZE;
const GRID_LEFT = (CANVAS_WIDTH - GRID_SIZE) / 2;
const GRID_TOP = HEADER_HEIGHT + TOP_MARGIN;
const SIDEBOARD_LEFT = (CANVAS_WIDTH - SIDEBOARD_WIDTH) / 2;
/** X-coordinate of the center of the grid */
export const GRID_X = GRID_LEFT + GRID_SIZE / 2;
/** Y-coordinate of the center of the grid */
export const GRID_Y = GRID_TOP + GRID_SIZE / 2;
/** X-coordinate of the center of the sideboard */
export const SIDEBOARD_X = SIDEBOARD_LEFT + SIDEBOARD_WIDTH / 2;
/** Y-coordinate of the center of the sideboard */
export const SIDEBOARD_Y = GRID_TOP + GRID_SIZE + BOX_GAP + CELL_WIDTH / 2;
export const BOARD_AREA_WIDTH = MARGIN + SIDEBOARD_WIDTH + MARGIN;
/** Leaves the same gap under the sideboard's frame as there is above it */
export const BOARD_AREA_HEIGHT =
  SIDEBOARD_Y + CELL_WIDTH / 2 + BOX_GAP - FRAME - HEADER_HEIGHT;
export const SHOP_TOP = HEADER_HEIGHT + BOARD_AREA_HEIGHT;
export const CANVAS_HEIGHT = SHOP_TOP + SHOP_HEIGHT;

/** What shows of the left gap, as the mainboard's frame covers its inner edge */
export const LEFT_GAP = {
  left: SIDEBOARD_LEFT,
  top: GRID_TOP,
  width: GRID_LEFT - FRAME - SIDEBOARD_LEFT,
  height: GRID_SIZE,
};

/** Bonus slots, from the bottom up. Neighbours share the frame between them. */
export const BONUS_SLOTS = Array.from({ length: MAX_BONUS_SLOTS }, (_, i) => ({
  x: SIDEBOARD_LEFT + CELL_WIDTH / 2,
  y: GRID_TOP + GRID_SIZE - CELL_WIDTH / 2 - i * (CELL_WIDTH + FRAME),
}));

/** The slots in the item bag */
export const ITEM_BAG = {
  left: GRID_LEFT + GRID_SIZE + FRAME,
  top: GRID_TOP + GRID_SIZE - 168,
  width: LEFT_GAP.width,
  height: 168,
};
/** The bag itself, which goes under the mainboard's frame */
export const ITEM_BAG_BOX = {
  ...ITEM_BAG,
  left: ITEM_BAG.left - 2 * FRAME,
  width: ITEM_BAG.width + 2 * FRAME,
};

/**
 * Pokemon stand near the bottom of their sprite frame, so sprites are drawn a little above
 * the middle of their cell.
 */
export const SPRITE_OFFSET_Y = -4;

/** Returns the graphical x and y coordinates for a Pokemon in a bonus slot */
export function getCoordinatesForBonusSlot(index: number): Coords {
  const { x, y } = BONUS_SLOTS[index];
  return { x, y: y + SPRITE_OFFSET_Y };
}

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
