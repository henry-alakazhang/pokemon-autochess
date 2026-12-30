import { CSSProperties, useEffect, useRef, useState } from 'react';
import type { GameState } from '../../core/game-state';
import { createGame } from '../../game';
import { GameEvents, PokemonCardRequest } from '../../game.events';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_Y,
} from '../../scenes/game/board-layout';
import { GameScene } from '../../scenes/game/game.scene';
import { BoardBackdrop } from './backdrops/BoardBackdrop';
import { HudBackdrop } from './backdrops/HudBackdrop';
import { GameHud } from './GameHud';
import './GameScreen.css';
import { PokemonCard } from './pokemon-card/PokemonCard';

const HEADER_HEIGHT = 32;
const SHOP_HEIGHT = 126;
const WIDTH = 1000;
const HEIGHT = HEADER_HEIGHT + CANVAS_HEIGHT + SHOP_HEIGHT;

const SIZES = {
  width: WIDTH,
  height: HEIGHT,
  '--header-height': `${HEADER_HEIGHT}px`,
  '--canvas-width': `${CANVAS_WIDTH}px`,
  '--canvas-height': `${CANVAS_HEIGHT}px`,
  // How far the mainboard's centre is below the centre of the canvas
  '--board-offset-y': `${GRID_Y - CANVAS_HEIGHT / 2}px`,
} as CSSProperties;

/** Size of the card, to keep it inside the window */
const CARD_WIDTH = 360;
const CARD_HEIGHT = 262;

/**
 * Calculate card location based on Phaser event.
 * Opens to the top right unless it doesn't fit, in which case we flip it to a different position.
 */
function getCardStyle(card: PokemonCardRequest, game: Phaser.Game) {
  // Read + rescale Phaser canvas coords to window coords
  const { left, top, width, height } = game.canvas.getBoundingClientRect();
  const x = card.x / game.scale.width;
  const y = card.y / game.scale.height;
  const flipX =
    left + x * width + CARD_WIDTH > document.documentElement.clientWidth;
  const flipY = top + y * height < CARD_HEIGHT;
  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    transform: `translate(${flipX ? '-100%' : '0'}, ${flipY ? '0' : '-100%'})`,
  };
}

interface Props {
  state?: GameState;
  onProgress: (progress: number | null) => void;
  onExit: () => void;
}

export function GameScreen({ state, onProgress, onExit }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [readyGame, setReadyGame] = useState<Phaser.Game>();
  const [card, setCard] = useState<PokemonCardRequest>();

  useEffect(() => {
    let game: Phaser.Game | undefined;
    // Strict Mode can discard this mount before Phaser's first frame.
    const frame = requestAnimationFrame(() => {
      const instance = createGame(container.current!);
      game = instance;
      instance.events.on(GameEvents.LOAD_PROGRESS, onProgress);
      instance.events.once(GameEvents.LOAD_COMPLETE, () => {
        setReadyGame(instance);
        onProgress(null);
      });
    });

    return () => {
      cancelAnimationFrame(frame);
      game?.events.off(GameEvents.LOAD_PROGRESS, onProgress);
      game?.events.off(GameEvents.LOAD_COMPLETE);
      game?.destroy(true);
    };
  }, [onProgress]);

  useEffect(() => {
    if (!readyGame) {
      return;
    }
    if (!state) {
      readyGame.scene.stop(GameScene.KEY);
      return;
    }

    // Phaser boots in a hidden container. Measure it again when it has a layout.
    readyGame.scale.getParentBounds();
    readyGame.scale.refresh();
    readyGame.scene.start(GameScene.KEY, state);
  }, [state, readyGame]);

  useEffect(() => {
    if (!readyGame) {
      return;
    }
    const hideCard = (owner?: object) =>
      setCard((current) =>
        !owner || current?.owner === owner ? undefined : current
      );
    readyGame.events.on(GameEvents.SHOW_POKEMON_CARD, setCard);
    readyGame.events.on(GameEvents.HIDE_POKEMON_CARD, hideCard);
    return () => {
      readyGame.events.off(GameEvents.SHOW_POKEMON_CARD, setCard);
      readyGame.events.off(GameEvents.HIDE_POKEMON_CARD, hideCard);
    };
  }, [readyGame]);

  return (
    <div className="game-screen" style={SIZES}>
      <HudBackdrop
        width={WIDTH}
        height={HEIGHT}
        centreY={HEADER_HEIGHT + GRID_Y}
      />
      <div className="game-screen__stage">
        <BoardBackdrop />
        <div
          ref={container}
          className="game-screen__canvas"
          onContextMenu={(event) => event.preventDefault()}
          // Capture so this runs before Phaser, which may open a new card for the same click
          onPointerDownCapture={() => setCard(undefined)}
        />
      </div>
      {state && <GameHud state={state} onExit={onExit} />}
      {state && card && readyGame && (
        <div className="game-screen__stage game-screen__stage--overlay">
          <div
            className="game-screen__card"
            style={getCardStyle(card, readyGame)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <PokemonCard pokemon={card.pokemon} />
          </div>
        </div>
      )}
    </div>
  );
}
