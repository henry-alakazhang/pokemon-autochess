import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import type { GameState } from '../../core/game-state';
import { CornerButton } from '../components/CornerButton';
import { FightButton } from '../components/FightButton';
import { MenuButton } from '../components/MenuButton';
import { Panel } from '../components/Panel';
import { Shop } from './Shop';
import './game-hud.css';

interface Props {
  state: GameState;
  onExit: () => void;
}

export const GameHud = observer(function GameHud({ state, onExit }: Props) {
  const { stageIndex, round, stage, viewedPlayer, phase } = state;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') {
        return;
      }
      // A focused button already handles Space as a click
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('button, input, textarea')
      ) {
        return;
      }
      event.preventDefault();
      state.toggleShop();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state]);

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
