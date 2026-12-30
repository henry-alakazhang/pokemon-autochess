import { observer } from 'mobx-react-lite';
import type { GameState } from '../../../core/game-state';
import { Panel } from '../../components/Panel';
import './ResultBanner.css';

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
    <Panel className="result-banner">
      <span className="bw-text">{text}</span>
    </Panel>
  );
});
