import { observer } from 'mobx-react-lite';
import type { CSSProperties } from 'react';
import { BENCH_SIZE, BOARD_WIDTH } from '../../core/board-size';
import type { GameState } from '../../core/game-state';
import {
  BONUS_SLOTS,
  CELL_WIDTH,
  GRID_X,
  GRID_Y,
  ITEM_TRAY,
  SIDEBOARD_X,
  SIDEBOARD_Y,
} from '../../scenes/game/board-layout';
import './board-backdrop.css';

// The Poke Center box wallpaper, made square and dimmed, with the opponent's half turned red
const ARENA_WALLPAPER = 'arena';
const BENCH_WALLPAPER = 'forest';
// The arena's blue and its Poke Ball, off-centre because the mainboard covers the right edge
const BONUS_WALLPAPER = 'bonus-slot';

/** A box centred on a point of the canvas. The frame is drawn outside it. */
function box(
  { x, y }: { x: number; y: number },
  width: number,
  height: number,
  wallpaper: string
) {
  return {
    left: x - width / 2,
    top: y - height / 2,
    width,
    height,
    backgroundImage: `url(assets/ui/box/${wallpaper}.png)`,
    '--cell-width': `${CELL_WIDTH}px`,
  } as CSSProperties;
}

const GRID_SIZE = BOARD_WIDTH * CELL_WIDTH;

/** Everything drawn behind the Phaser canvas: the boxes the Pokemon stand in */
export const BoardBackdrop = observer(function BoardBackdrop({
  state,
}: {
  state?: GameState;
}) {
  const unlocked = state?.viewedPlayer.bonusSlots ?? 0;

  return (
    <div className="board-backdrop">
      {/* These come first so they tuck in behind the mainboard */}
      {BONUS_SLOTS.map((slot, i) => (
        <div
          key={i}
          className={`board-box board-box--bonus ${i < unlocked ? '' : 'board-box--closed'}`}
          style={box(slot, CELL_WIDTH, CELL_WIDTH, BONUS_WALLPAPER)}
        />
      ))}
      {/* TODO: items go here */}
      <div className="board-backdrop__placeholder" style={ITEM_TRAY} />
      <div
        className="board-box"
        style={box(
          { x: GRID_X, y: GRID_Y },
          GRID_SIZE,
          GRID_SIZE,
          ARENA_WALLPAPER
        )}
      />
      <div
        className="board-box"
        style={box(
          { x: SIDEBOARD_X, y: SIDEBOARD_Y },
          BENCH_SIZE * CELL_WIDTH,
          CELL_WIDTH,
          BENCH_WALLPAPER
        )}
      />
    </div>
  );
});
