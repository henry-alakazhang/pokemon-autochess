import { useEffect, useRef, useState } from 'react';
import { GameEvents, LOADED_REGISTRY_KEY } from '../game.events';
import { getOrCreateGame, PokemonAutochessGame } from '../game';
import { GameMode } from '../scenes/game/game.helpers';
import { GameScene } from '../scenes/game/game.scene';
import { MainMenu } from './menu/MainMenu';

type Screen = 'menu' | 'game';

export function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<PokemonAutochessGame>(null);
  const [screen, setScreen] = useState<Screen>('menu');
  const [loadProgress, setLoadProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const game = getOrCreateGame(canvasRef.current!);
    gameRef.current = game;

    if (game.registry.get(LOADED_REGISTRY_KEY)) {
      setLoaded(true);
    }

    const onProgress = (progress: number) => setLoadProgress(progress);
    const onComplete = () => setLoaded(true);
    const onExit = () => setScreen('menu');
    game.events.on(GameEvents.LOAD_PROGRESS, onProgress);
    game.events.on(GameEvents.LOAD_COMPLETE, onComplete);
    game.events.on(GameEvents.EXIT_TO_MENU, onExit);
    return () => {
      game.events.off(GameEvents.LOAD_PROGRESS, onProgress);
      game.events.off(GameEvents.LOAD_COMPLETE, onComplete);
      game.events.off(GameEvents.EXIT_TO_MENU, onExit);
    };
  }, []);

  const startGame = (mode: GameMode) => {
    gameRef.current?.scene.start(GameScene.KEY, mode);
    setScreen('game');
  };

  return (
    <div className="app">
      {screen === 'menu' && (
        <MainMenu
          loaded={loaded}
          loadProgress={loadProgress}
          onStart={startGame}
        />
      )}
      <div
        ref={canvasRef}
        className="game-canvas"
        hidden={screen !== 'game'}
        // right click is used to show Pokemon info
        onContextMenu={(e) => e.preventDefault()}
      />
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
