import { useCallback, useState } from 'react';
import { GameState } from '../core/game-state';
import { GameBoard } from './game/GameBoard';
import { MainMenu } from './menu/MainMenu';
import './game/game.css';

export function App() {
  const [game, setGame] = useState<GameState>();
  const [progress, setProgress] = useState<number | null>(0);
  const exit = useCallback(() => setGame(undefined), []);

  return (
    <div className="app">
      {!game && (
        <MainMenu
          loaded={progress === null}
          loadProgress={progress ?? 1}
          onStart={(mode) => setGame(new GameState(mode))}
        />
      )}
      <main hidden={!game} className="game-screen">
        <GameBoard state={game} onProgress={setProgress} onExit={exit} />
      </main>
      <footer className="description">
        <p>
          Have you ever played DAC, TFT, Underlords, Hearthstone Battlegrounds
          or one of the other billion auto-battlers out there, and thought
          &quot;man, this would be cool with Pokemon&quot;?
        </p>
        <p>Well, stop thinking and start rolling.</p>
        <p className="description__credit">
          Made by NinjaCaterpie.{' '}
          <a href="https://github.com/henry-alakazhang/pokemon-autochess">
            Source here
          </a>
          .
          <br />
          Contributions and bug reports welcome!
        </p>
      </footer>
    </div>
  );
}
