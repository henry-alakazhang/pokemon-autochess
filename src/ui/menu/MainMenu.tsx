import {
  GameMode,
  getDebugGameMode,
  getHyperRollGameMode,
} from '../../scenes/game/game.helpers';
import './menu.css';

const options = [
  { label: 'Play Hyper Roll (1P)', getMode: getHyperRollGameMode },
  { label: 'Debug Mode', getMode: getDebugGameMode },
];

interface Props {
  loaded: boolean;
  loadProgress: number;
  onStart: (mode: GameMode) => void;
}

export function MainMenu({ loaded, loadProgress, onStart }: Props) {
  return (
    <div className="main-menu">
      <img className="main-menu__logo" src="assets/logo.png" alt="" />

      <div className="main-menu__body">
        <ul className="main-menu__options">
          {options.map((option) => (
            <li key={option.label}>
              <button
                type="button"
                className="bw-button"
                disabled={!loaded}
                onClick={() => onStart(option.getMode())}
              >
                <span className="bw-text">{option.label}</span>
              </button>
            </li>
          ))}
        </ul>
        {!loaded && (
          <div
            className="load-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(loadProgress * 100)}
          >
            <div
              className="load-bar__fill"
              style={{ width: `${loadProgress * 100}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
