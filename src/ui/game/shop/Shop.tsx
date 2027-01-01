import { observer } from 'mobx-react-lite';
import { pokemonData, PokemonName } from '../../../core/data/pokemon.model';
import type { GameState } from '../../../core/game-state';
import { getBaseTexture } from '../../../helpers';
import { isOverShop } from '../../../scenes/game/board-layout';
import { PartySlot } from '../../components/PartySlot';
import { PokeballIcon } from '../../components/PokeballIcon';
import { useDrag } from '../useDrag';
import './Shop.css';

const TIERS = [1, 2, 3, 4, 5] as const;
const CARD_WIDTH = 158;
const CARD_HEIGHT = 112;

interface ShopCardProps {
  name: PokemonName;
  /** The player already has one, so it gets the highlighted slot colour */
  owned: boolean;
  disabled: boolean;
  onBuy: () => void;
}

function ShopCard({ name, owned, disabled, onBuy }: ShopCardProps) {
  const pokemon = pokemonData[name];
  const { drag, dragProps } = useDrag({
    disabled,
    onDrop: (point) => {
      if (!isOverShop(point)) {
        onBuy();
      }
    },
  });

  return (
    <PartySlot
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      selected={owned}
      data-dragging={drag && true}
      style={drag && { translate: `${drag.offset.x}px ${drag.offset.y}px` }}
      onClick={onBuy}
      {...dragProps}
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
          <PokeballIcon tier={pokemon.tier} />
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
          <PokeballIcon tier={tier} />
          {odds[tier]}%
        </span>
      ))}
    </div>
  );
});

export const Shop = observer(function Shop({ state }: Props) {
  const player = state.humanPlayer;
  const owned = new Set(
    player.allPokemon.map((unit) => pokemonData[unit.name].base)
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
              disabled={state.phase !== 'prep'}
              onBuy={() => player.buyPokemon(index)}
            />
          )}
        </li>
      ))}
    </ul>
  );
});
