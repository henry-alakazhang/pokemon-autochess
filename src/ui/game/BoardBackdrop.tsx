import type { CSSProperties } from 'react';
import { BENCH_SIZE, BOARD_WIDTH } from '../../core/player';
import {
  BENCH_CELL_HEIGHT,
  BENCH_CELL_WIDTH,
  CELL_WIDTH,
  GRID_X,
  GRID_Y,
  LEFT_COLUMN,
  SIDEBOARD_X,
  SIDEBOARD_Y,
} from '../../scenes/game/game.helpers';
import './board-backdrop.css';

// TODO: pick one frame and delete the other from the CSS
const FRAME: 'bw' | 'hgss' = 'hgss';
// The Poke Center box wallpaper, made square and dimmed, with the opponent's half turned red
const ARENA_WALLPAPER = 'arena';
const BENCH_WALLPAPER = 'forest';

/** A box of cells centred on a point of the canvas. The frame is drawn outside it. */
function box(
  x: number,
  y: number,
  columns: number,
  rows: number,
  cellWidth: number,
  cellHeight: number,
  wallpaper: string
) {
  return {
    left: x - (columns * cellWidth) / 2,
    top: y - (rows * cellHeight) / 2,
    width: columns * cellWidth,
    height: rows * cellHeight,
    backgroundImage: `url(assets/ui/box/${wallpaper}.png)`,
    '--cell-width': `${cellWidth}px`,
    '--cell-height': `${cellHeight}px`,
  } as CSSProperties;
}

/** Everything drawn behind the Phaser canvas: the boxes the Pokemon stand in */
export function BoardBackdrop() {
  return (
    <div className={`board-backdrop board-backdrop--${FRAME}`}>
      {/* TODO: augments, items and bonus slots go here */}
      <div className="board-backdrop__left" style={LEFT_COLUMN}>
        <div className="board-backdrop__placeholder" />
        <div className="board-backdrop__placeholder" />
        <div className="board-backdrop__placeholder" />
      </div>
      <div
        className="board-box"
        style={box(
          GRID_X,
          GRID_Y,
          BOARD_WIDTH,
          BOARD_WIDTH,
          CELL_WIDTH,
          CELL_WIDTH,
          ARENA_WALLPAPER
        )}
      />
      <div
        className="board-box"
        style={box(
          SIDEBOARD_X,
          SIDEBOARD_Y,
          BENCH_SIZE,
          1,
          BENCH_CELL_WIDTH,
          BENCH_CELL_HEIGHT,
          BENCH_WALLPAPER
        )}
      />
    </div>
  );
}
