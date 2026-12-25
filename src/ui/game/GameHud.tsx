import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { MenuButton } from '../components/MenuButton';
import { Panel } from '../components/Panel';
import './game-hud.css';

interface Props {
  state: GameState;
  onExit: () => void;
}

export const GameHud = observer(function GameHud({ state, onExit }: Props) {
  const { stageIndex, round, stage, viewedPlayer, phase } = state;

  return (
    <div className="game-hud">
      <Panel className="game-hud__round">
        <span className="bw-text">
          Stage {stageIndex + 1}: [{round}] / {stage.rounds}
        </span>
      </Panel>

      <Panel className="game-hud__player">
        <div className="bw-text">Level: {viewedPlayer.level}</div>
        <div className="bw-text">Gold: {viewedPlayer.gold}</div>
      </Panel>

      {phase !== 'combat' && (
        <div className="game-hud__action">
          {phase === 'prep' ? (
            <MenuButton onClick={() => state.beginCombat()}>
              Next Round
            </MenuButton>
          ) : (
            <MenuButton onClick={onExit}>Exit game</MenuButton>
          )}
        </div>
      )}
    </div>
  );
});
