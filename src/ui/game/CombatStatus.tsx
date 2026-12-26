import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import { Panel } from '../components/Panel';
import './combat-hud.css';

export const CombatStatus = observer(function CombatStatus({
  state,
}: {
  state: GameState;
}) {
  const { combat } = state;
  if (!combat) {
    return null;
  }

  return (
    <>
      <div className="bw-text combat-status__opponent">
        VS {combat.opponentName}
      </div>
      <Panel
        className={
          combat.spedUp
            ? 'combat-status__timer combat-status__timer--sped-up'
            : 'combat-status__timer'
        }
      >
        <span className="bw-text">{combat.secondsLeft}</span>
      </Panel>
    </>
  );
});
