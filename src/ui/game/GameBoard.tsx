import { useEffect, useRef, useState } from 'react';
import { createGame } from '../../game';
import { GameEvents } from '../../game.events';
import type { GameMode } from '../../scenes/game/game.helpers';
import { GameScene } from '../../scenes/game/game.scene';

interface Props {
  mode?: GameMode;
  onProgress: (progress: number | null) => void;
  onExit: () => void;
}

export function GameBoard({ mode, onProgress, onExit }: Props) {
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
      instance.events.on(GameEvents.EXIT_TO_MENU, onExit);
    });

    return () => {
      cancelAnimationFrame(frame);
      game?.events.off(GameEvents.LOAD_PROGRESS, onProgress);
      game?.events.off(GameEvents.LOAD_COMPLETE);
      game?.events.off(GameEvents.EXIT_TO_MENU, onExit);
      game?.destroy(true);
    };
  }, [onProgress, onExit]);

  useEffect(() => {
    if (!mode || !readyGame) {
      return;
    }

    // Phaser boots in a hidden container. Measure it again when it has a layout.
    readyGame.scale.getParentBounds();
    readyGame.scale.refresh();
    readyGame.scene.start(GameScene.KEY, mode);
  }, [mode, readyGame]);

  return (
    <div
      ref={container}
      className="game-canvas"
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
