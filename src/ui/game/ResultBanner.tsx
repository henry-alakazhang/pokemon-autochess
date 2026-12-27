import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { Panel } from '../components/Panel';
import './combat-hud.css';

function getResultText(state: GameState) {
  if (state.result === 'win') {
    return 'YOU WIN!!';
  }
  if (state.result === 'loss') {
    return state.mode.isPVE ? 'GAME OVER' : `YOU PLACED #${state.placement}`;
  }
  const roundResult = state.combat?.result;
  if (roundResult === 'draw') {
    return 'ROUND OVER: DRAW!';
  }
  if (roundResult) {
    return `ROUND OVER: ${roundResult.toUpperCase()} WINS!`;
  }
  return undefined;
}

export const ResultBanner = observer(function ResultBanner({
  state,
}: {
  state: GameState;
}) {
  const text = getResultText(state);
  if (!text) {
    return null;
  }

  return (
    <Panel
      className={
        state.result === 'win' ? 'game-banner game-banner--win' : 'game-banner'
      }
    >
      <span className="bw-text game-banner__text">{text}</span>
    </Panel>
  );
});
