import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { REROLL_COST } from '../../core/player';
import { CornerButton } from '../components/CornerButton';
import { FightButton } from '../components/FightButton';
import { MenuButton } from '../components/MenuButton';
import { NextCombat } from './NextCombat';
import { PlayerList } from './PlayerList';
import { ResultBanner } from './ResultBanner';
import { DamageChart } from './DamageChart';
import { CombatTimer } from './CombatTimer';
import { Shop, ShopOdds } from './Shop';
import { SynergyList } from './SynergyList';
import './game-hud.css';

interface Props {
  state: GameState;
  onExit: () => void;
}

export const GameHud = observer(function GameHud({ state, onExit }: Props) {
  const { stageIndex, round, stage, viewedPlayer, phase, combat } = state;

  return (
    <div className="game-hud">
      <header className="game-hud__header">
        <span>
          Stage {stageIndex + 1}: [{round}] / {stage.rounds}
        </span>
        {combat && (
          <span className="game-hud__opponent">VS {combat.opponentName}</span>
        )}
      </header>

      <SynergyList
        key={viewedPlayer.playerName}
        synergies={viewedPlayer.synergies}
      />

      <aside className="game-hud__sidebar">
        <PlayerList state={state} />
        {state.mode.isPVE && <NextCombat round={state.neutralRound} />}
        <DamageChart state={state} />
      </aside>

      {phase === 'prep' && (
        <div className="game-hud__fight">
          <FightButton onClick={() => state.beginCombat()}>Fight!</FightButton>
        </div>
      )}
      {phase === 'finished' && (
        <div className="game-hud__exit">
          <MenuButton onClick={onExit}>Exit game</MenuButton>
        </div>
      )}
      <CombatTimer state={state} />
      <ResultBanner state={state} />

      <div className="game-hud__bottom">
        <div className="game-hud__tab game-hud__tab--gold">
          <img className="shop__ball" src="assets/fx/pokeball-1.png" alt="" />
          {viewedPlayer.gold}
        </div>
        <div className="game-hud__tab game-hud__tab--odds">
          <ShopOdds state={state} />
        </div>
        {/* TODO: buy levels */}
        <CornerButton tone="bag" corner="bottom-left">
          {`Level\n${viewedPlayer.level}`}
        </CornerButton>
        <Shop state={state} />
        <CornerButton
          tone="run"
          aria-label="Reroll"
          disabled={phase !== 'prep'}
          onClick={() => state.rerollShop()}
        >
          <img src="assets/ui/reroll.png" alt="" />
          <span className="game-hud__cost bw-text">
            {REROLL_COST}
            <img className="shop__ball" src="assets/fx/pokeball-1.png" alt="" />
          </span>
        </CornerButton>
      </div>
    </div>
  );
});
