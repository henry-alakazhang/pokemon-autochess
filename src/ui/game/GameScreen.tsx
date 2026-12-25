import { useCallback, useState } from 'react';
import type { GameMode } from '../../scenes/game/game.helpers';
import { MainMenu } from '../menu/MainMenu';
import { GameBoard } from './GameBoard';
import './game.css';

export function GameScreen() {
  const [mode, setMode] = useState<GameMode>();
  const [progress, setProgress] = useState<number | null>(0);
  const exit = useCallback(() => setMode(undefined), []);

  return (
    <>
      {!mode && (
        <MainMenu
          loaded={progress === null}
          loadProgress={progress ?? 1}
          onStart={setMode}
        />
      )}
      <main hidden={!mode} className="game-screen">
        <GameBoard mode={mode} onProgress={setProgress} onExit={exit} />
      </main>
    </>
  );
}
