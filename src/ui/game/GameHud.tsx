import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { CornerButton } from '../components/CornerButton';
import { FightButton } from '../components/FightButton';
import { MenuButton } from '../components/MenuButton';
import { Panel } from '../components/Panel';
import { NextCombat } from './NextCombat';
import { PlayerList } from './PlayerList';
import { ResultBanner } from './ResultBanner';
import { DamageChart } from './DamageChart';
import { CombatStatus } from './CombatStatus';
import { Shop } from './Shop';
import { SynergyList } from './SynergyList';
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

      <SynergyList
        key={viewedPlayer.playerName}
        synergies={viewedPlayer.synergies}
      />

      <Panel className="game-hud__round">
        <span className="bw-text">
          Stage {stageIndex + 1}: [{round}] / {stage.rounds}
        </span>
        <CombatStatus state={state} />
      </Panel>

      <aside className="game-hud__sidebar">
        <PlayerList state={state} />
        {state.mode.isPVE && <NextCombat round={state.neutralRound} />}
        <DamageChart state={state} />
      </aside>
      <ResultBanner state={state} />

      {phase === 'prep' && state.shopOpen && <Shop state={state} />}

      {phase === 'prep' && (
        <>
          <div className="game-hud__action">
            <FightButton onClick={() => state.beginCombat()}>
              Fight!
            </FightButton>
          </div>
          <div className="game-hud__shop">
            <CornerButton onClick={() => state.toggleShop()}>Shop</CornerButton>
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
