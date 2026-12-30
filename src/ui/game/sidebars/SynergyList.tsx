import { observer } from 'mobx-react-lite';
import {
  CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Category,
  getNextThreshold,
  synergyData,
  Type,
  types,
} from '../../../core/data/game.model';
import {
  pokemonData,
  pokemonPerSynergy,
} from '../../../core/data/pokemon.model';
import type { Player } from '../../../core/player';
import { Panel } from '../../components/Panel';
import { PokeballIcon } from '../../components/PokeballIcon';
import './SynergyList.css';

const PAGE_SIZE = 12;
/** Gives the pointer time to cross from a tab to its tooltip */
const CLOSE_DELAY_MS = 150;

interface Props {
  synergies: Player['synergies'];
}

function isType(category: Category): category is Type {
  return (types as readonly Category[]).includes(category);
}

function SynergyTooltip({ category }: { category: Category }) {
  const { displayName, description } = synergyData[category];
  const ref = useRef<HTMLDivElement>(null);

  // Move the tooltip up if it would run off the bottom of the screen
  useLayoutEffect(() => {
    const tooltip = ref.current!;
    const screen = tooltip.closest('.game-screen');
    if (screen) {
      tooltip.style.top = '';
      const overflow =
        tooltip.getBoundingClientRect().bottom -
        screen.getBoundingClientRect().bottom;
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
        <div className="synergy-tooltip__team">
          {pokemonPerSynergy[category].map((name) => (
            <div key={name} className="synergy-tooltip__pokemon">
              <span
                className="synergy-tooltip__pokemon-mini"
                style={{
                  backgroundImage: `url(assets/pokemon/mini/${name}.png)`,
                }}
              />
              <Panel className="synergy-tooltip__pokemon-name bw-text">
                {pokemonData[name].displayName}
                <span className="synergy-tooltip__pokemon-cost">
                  {pokemonData[name].tier}
                  <PokeballIcon tier={pokemonData[name].tier} />
                </span>
              </Panel>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export const SynergyList = observer(function SynergyList({
  synergies: all,
}: Props) {
  const closeTimer = useRef<number>(undefined);
  const [hovered, setHovered] = useState<Category>();
  const [selectedPage, setPage] = useState(0);
  const pages = Math.ceil(all.length / PAGE_SIZE);
  // The selected page can disappear when synergies are lost
  const page = Math.max(0, Math.min(selectedPage, pages - 1));
  const synergies = all.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const open = (category: Category) => {
    window.clearTimeout(closeTimer.current);
    setHovered(category);
  };
  const close = () => {
    closeTimer.current = window.setTimeout(
      () => setHovered(undefined),
      CLOSE_DELAY_MS
    );
  };
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (synergies.length === 0) {
    return null;
  }

  return (
    <div
      className={
        pages > 1 ? 'synergy-list synergy-list--paged' : 'synergy-list'
      }
    >
      {synergies.map(({ category, count, tier }) => (
        <div
          key={category}
          className="synergy-list__item"
          onMouseEnter={() => open(category)}
          onMouseLeave={close}
        >
          <div className={`synergy-tab synergy-tab--tier-${tier}`}>
            <span className="synergy-tab__frame" />
            <span className="synergy-tab__count">
              {count}/{getNextThreshold(synergyData[category], count)}
            </span>
            <img
              className="synergy-tab__badge"
              src={`assets/fx/types/${category}.png`}
              alt={synergyData[category].displayName}
            />
          </div>
          {hovered === category && <SynergyTooltip category={category} />}
        </div>
      ))}
      {pages > 1 && (
        <div className="synergy-list__pager">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            &lt;
          </button>
          <button
            type="button"
            aria-label="Next page"
            disabled={page === pages - 1}
            onClick={() => setPage(page + 1)}
          >
            &gt;
          </button>
        </div>
      )}
    </div>
  );
});
