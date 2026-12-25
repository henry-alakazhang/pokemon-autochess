import { GameScreen } from './game/GameScreen';

export function App() {
  return (
    <div className="app">
      <GameScreen />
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
