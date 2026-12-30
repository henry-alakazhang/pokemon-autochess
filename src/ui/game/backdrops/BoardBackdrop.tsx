import { observer } from 'mobx-react-lite';
import type { CSSProperties } from 'react';
import { BENCH_SIZE, BOARD_WIDTH } from '../../../core/board-size';
import type { GameState } from '../../../core/game-state';
import {
  BONUS_SLOTS,
  CELL_WIDTH,
  GRID_X,
  GRID_Y,
  ITEM_TRAY,
  SIDEBOARD_X,
  SIDEBOARD_Y,
} from '../../../scenes/game/board-layout';
import './BoardBackdrop.css';

const ARENA_WALLPAPER = 'arena';
const BENCH_WALLPAPER = 'forest';
const BONUS_WALLPAPER = 'bonus-slot';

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

export const BoardBackdrop = observer(function BoardBackdrop({
  state,
}: {
  state?: GameState;
}) {
  const openSlots = state?.viewedPlayer.bonusSlotCount ?? 0;
  return (
    <div className="board-backdrop">
      {/* put these first so they automatically go behind the mainboard */}
      {BONUS_SLOTS.map((slot, i) => (
        <div
          key={i}
          className={`board-box board-box--bonus ${i < openSlots ? '' : 'board-box--closed'}`}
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
