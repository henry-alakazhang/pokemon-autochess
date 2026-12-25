import { useEffect, useRef, useState } from 'react';
import { createGame } from '../../game';
import { GameEvents } from '../../game.events';
import type { GameState } from '../../core/game-state';
import { GameScene } from '../../scenes/game/game.scene';
import { GameHud } from './GameHud';

interface Props {
  state?: GameState;
  onProgress: (progress: number | null) => void;
  onExit: () => void;
}

export function GameBoard({ state, onProgress, onExit }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [readyGame, setReadyGame] = useState<Phaser.Game>();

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

  return (
    <div className="game-board">
      <div
        ref={container}
        className="game-canvas"
        onContextMenu={(event) => event.preventDefault()}
      />
      {state && <GameHud state={state} onExit={onExit} />}
    </div>
  );
}
