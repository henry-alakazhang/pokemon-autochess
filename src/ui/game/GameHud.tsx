import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { FightButton } from '../components/FightButton';
import { MenuButton } from '../components/MenuButton';
import { OctagonButton } from '../components/OctagonButton';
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
      <Panel className="game-hud__player">
        <div className="bw-text">Level: {viewedPlayer.level}</div>
        <div className="bw-text">Gold: {viewedPlayer.gold}</div>
      </Panel>

      <Panel className="game-hud__round">
        <span className="bw-text">
          Stage {stageIndex + 1}: [{round}] / {stage.rounds}
        </span>
      </Panel>

      {phase === 'prep' && (
        <>
          <div className="game-hud__action">
            <FightButton onClick={() => state.beginCombat()}>
              Next Round
            </FightButton>
          </div>
          <div className="game-hud__shop">
            <OctagonButton onClick={() => state.toggleShop()}>
              Shop
            </OctagonButton>
          </div>
        </>
      )}

      {phase === 'finished' && (
        <div className="game-hud__action game-hud__action--exit">
          <MenuButton onClick={onExit}>Exit game</MenuButton>
        </div>
      )}
    </div>
  );
});
