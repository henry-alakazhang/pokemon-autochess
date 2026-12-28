import { observer } from 'mobx-react-lite';
import { pokemonData, PokemonName } from '../../core/data/pokemon.model';
import type { GameState } from '../../core/game-state';
import { getBaseTexture, isDefined } from '../../helpers';
import { PartySlot } from '../components/PartySlot';
import './shop.css';

const TIERS = [1, 2, 3, 4, 5] as const;
const CARD_WIDTH = 158;
const CARD_HEIGHT = 112;

interface ShopCardProps {
  name: PokemonName;
  /** The player already has one, so it gets the highlighted slot colour */
  owned: boolean;
  onBuy: () => void;
}

function ShopCard({ name, owned, onBuy }: ShopCardProps) {
  const pokemon = pokemonData[name];
  return (
    <PartySlot
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      selected={owned}
      onClick={onBuy}
    >
      <span className="shop-card">
        <span className="shop-card__name">{pokemon.displayName}</span>
        <span className="shop-card__types">
          {pokemon.categories.map((category) => (
            <img
              key={category}
              src={`assets/fx/types/${category}.png`}
              alt={category}
            />
          ))}
        </span>
        <span className="shop-card__cost">
          {pokemon.tier}
          <img
            className="shop__ball"
            src={`assets/fx/pokeball-${pokemon.tier}.png`}
            alt=""
          />
        </span>
        <img
          className="shop-card__sprite"
          src={`assets/pokemon/front/${getBaseTexture(name)}.png`}
          alt=""
        />
      </span>
    </PartySlot>
  );
}

interface Props {
  state: GameState;
}

export const ShopOdds = observer(function ShopOdds({ state }: Props) {
  const odds = state.mode.levels[state.humanPlayer.level].shopOdds;
  return (
    <div className="shop-odds">
      {TIERS.map((tier) => (
        <span key={tier} className="shop-odds__tier">
          <img
            className="shop__ball"
            src={`assets/fx/pokeball-${tier}.png`}
            alt=""
          />
          {odds[tier]}%
        </span>
      ))}
    </div>
  );
});

export const Shop = observer(function Shop({ state }: Props) {
  const player = state.humanPlayer;
  const owned = new Set(
    [...player.deployed, ...player.sideboard]
      .filter(isDefined)
      .map((unit) => pokemonData[unit.name].base)
  );

  return (
    <ul
      className={state.phase === 'prep' ? 'shop' : 'shop shop--closed'}
      inert={state.phase !== 'prep'}
    >
      {player.currentShop.map((name, index) => (
        <li key={index} style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}>
          {name && (
            <ShopCard
              name={name}
              owned={owned.has(name)}
              onBuy={() => player.buyPokemon(index)}
            />
          )}
        </li>
      ))}
    </ul>
  );
});
