import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { CornerButton, CornerButtonLabel } from '../components/CornerButton';
import { ExpBar } from '../components/ExpBar';
import { FightButton } from '../components/FightButton';
import { MenuButton } from '../components/MenuButton';
import { CombatTimer } from './CombatTimer';
import { DamageChart } from './DamageChart';
import { NextCombat } from './NextCombat';
import { PlayerList } from './PlayerList';
import { ResultBanner } from './ResultBanner';
import { Shop, ShopOdds } from './Shop';
import { SynergyList } from './SynergyList';
import './game-hud.css';

interface Props {
  state: GameState;
  onExit: () => void;
}

export const GameHud = observer(function GameHud({ state, onExit }: Props) {
  const { stageIndex, round, stage, humanPlayer, viewedPlayer, phase, combat } =
    state;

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
          <div className="game-hud__level-info">
            Dex Level: {humanPlayer.level}
            <div className="game-hud__exp-bar-container">
              <ExpBar
                value={humanPlayer.exp}
                max={humanPlayer.expToLevel}
                chunkSize={humanPlayer.expRates?.buyGain ?? 999}
              />
              <span className="game-hud__exp-text">
                {humanPlayer.expToLevel ? humanPlayer.exp : '-'}/
                {humanPlayer.expToLevel ?? '-'}
              </span>
            </div>
          </div>
          <span className="game-hud__separator"></span>
          <img className="shop__ball" src="assets/fx/pokeball-1.png" alt="" />
          {humanPlayer.gold}
        </div>
        <div className="game-hud__tab game-hud__tab--odds">
          <ShopOdds state={state} />
        </div>
        <CornerButton
          tone="bag"
          corner="bottom-left"
          disabled={
            !humanPlayer.expToLevel ||
            humanPlayer.gold < (humanPlayer.expRates?.buyCost ?? 0)
          }
          onClick={() => humanPlayer.buyExp()}
        >
          {(humanPlayer.expRates && humanPlayer.expToLevel && (
            <>
              <CornerButtonLabel text="Upgrade" />
              <img src="assets/ui/upgrade.png" alt="" />
              <span className="game-hud__cost bw-text">
                {humanPlayer.expRates?.buyCost}
                <img
                  className="shop__ball"
                  src="assets/fx/pokeball-1.png"
                  alt=""
                />
              </span>
            </>
          )) ||
            (humanPlayer.expRates && (
              <CornerButtonLabel text="Max level" />
            )) || <CornerButtonLabel text="Auto levels" />}
        </CornerButton>
        <Shop state={state} />
        <CornerButton
          tone="run"
          disabled={humanPlayer.gold < humanPlayer.rerollCost}
          onClick={() => state.rerollShop()}
        >
          <CornerButtonLabel text="Refresh" />
          <img src="assets/ui/reroll.png" alt="" />
          <span className="game-hud__cost bw-text">
            {humanPlayer.rerollCost}
            <img className="shop__ball" src="assets/fx/pokeball-1.png" alt="" />
          </span>
        </CornerButton>
      </div>
    </div>
  );
});
