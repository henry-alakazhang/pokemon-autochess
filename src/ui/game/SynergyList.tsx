import { observer } from 'mobx-react-lite';
import { CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import {
  Category,
  getNextThreshold,
  synergyData,
  Type,
  types,
} from '../../core/data/game.model';
import { pokemonPerSynergy } from '../../core/data/pokemon.model';
import type { Player } from '../../core/player';
import { Panel } from '../components/Panel';
import './synergy-list.css';

const MAX_SHOWN = 12;

interface Props {
  synergies: Player['synergies'];
}

function isType(category: Category): category is Type {
  return (types as readonly Category[]).includes(category);
}

function SynergyTooltip({ category }: { category: Category }) {
  const { displayName, description } = synergyData[category];
  const ref = useRef<HTMLDivElement>(null);

  // Move the tooltip up if it would run off the bottom of the board
  useLayoutEffect(() => {
    const tooltip = ref.current!;
    const board = tooltip.closest('.game-board');
    if (board) {
      tooltip.style.top = '';
      const overflow =
        tooltip.getBoundingClientRect().bottom -
        board.getBoundingClientRect().bottom;
      tooltip.style.top = `${-Math.max(0, Math.ceil(overflow))}px`;
    }
  }, []);

  return (
    <div ref={ref} className="synergy-tooltip">
      <Panel>
        {isType(category) ? (
          <div
            className="synergy-tooltip__title synergy-tooltip__title--type bw-text"
            style={
              { '--type-colour': `var(--type-${category})` } as CSSProperties
            }
          >
            {displayName}
          </div>
        ) : (
          <div className="synergy-tooltip__title bw-text">{displayName}</div>
        )}
        <div className="synergy-tooltip__description bw-text">
          {description}
        </div>
        <div className="synergy-tooltip__pokemon">
          {pokemonPerSynergy[category].map((name) => (
            <span
              key={name}
              className="synergy-tooltip__mini"
              style={{
                backgroundImage: `url(assets/pokemon/mini/${name}.png)`,
              }}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}

export const SynergyList = observer(function SynergyList({
  synergies: all,
}: Props) {
  const [hovered, setHovered] = useState<Category>();
  const synergies = all.slice(0, MAX_SHOWN);

  if (synergies.length === 0) {
    return null;
  }

  return (
    <div className="synergy-list">
      {synergies.map(({ category, count, tier }) => (
        <div
          key={category}
          className={`synergy-tab synergy-tab--tier-${tier}`}
          onMouseEnter={() => setHovered(category)}
          onMouseLeave={() => setHovered(undefined)}
        >
          <span className="synergy-tab__frame" />
          <span className="synergy-tab__count">
            {count}/{getNextThreshold(synergyData[category], count)}
          </span>
          <img
            className="synergy-tab__badge"
            src={`assets/fx/types/${category}.png`}
            alt={synergyData[category].displayName}
          />
          {hovered === category && <SynergyTooltip category={category} />}
        </div>
      ))}
    </div>
  );
});
