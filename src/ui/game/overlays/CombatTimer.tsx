import { observer } from 'mobx-react-lite';
import type { GameState } from '../../../core/game-state';
import './CombatTimer.css';

export const CombatTimer = observer(function CombatTimer({
  state,
}: {
  state: GameState;
}) {
  const { combat } = state;
  if (!combat) {
    return null;
  }

  return (
    <div
      className={
        combat.spedUp ? 'combat-timer combat-timer--sped-up' : 'combat-timer'
      }
    >
      {combat.secondsLeft}
    </div>
  );
});
