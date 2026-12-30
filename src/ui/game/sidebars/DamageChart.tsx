import { observer } from 'mobx-react-lite';
import type { GameState } from '../../../core/game-state';
import { getBaseTexture } from '../../../helpers';
import './DamageChart.css';

interface Props {
  state: GameState;
}

export const DamageChart = observer(function DamageChart({ state }: Props) {
  const entries = state.damageChart;
  const max = entries[0]?.amount ?? 0;

  if (entries.length === 0) {
    return null;
  }

  return (
    <ol className="damage-chart">
      {entries.map(({ id, name, amount }) => (
        <li key={id} className="damage-chart__entry">
          <span
            className="damage-chart__icon"
            style={{
              backgroundImage: `url(assets/pokemon/mini/${getBaseTexture(name)}.png)`,
            }}
          />
          <span className="damage-chart__track">
            <span
              className="damage-chart__bar"
              style={{ width: Math.floor((amount / max) * 30) * 2 }}
            />
          </span>
          <span className="damage-chart__amount">{amount}</span>
        </li>
      ))}
    </ol>
  );
});
