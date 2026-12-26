import { observer } from 'mobx-react-lite';
import { pokemonData, PokemonName } from '../../core/data/pokemon.model';
import type { GameState } from '../../core/game-state';
import { getBaseTexture, isDefined } from '../../helpers';
import { MenuButton } from '../components/MenuButton';
import { Panel } from '../components/Panel';
import { PartySlot } from '../components/PartySlot';
import './shop.css';

const TIERS = [1, 2, 3, 4, 5] as const;
const CARD_WIDTH = 170;
const CARD_HEIGHT = 118;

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

export const Shop = observer(function Shop({ state }: Props) {
  const player = state.humanPlayer;
  const odds = state.mode.levels[player.level].shopOdds;
  const owned = new Set(
    [...player.deployed, ...player.sideboard]
      .filter(isDefined)
      .map((unit) => pokemonData[unit.name].base)
  );

  return (
    <Panel className="shop">
      <ul className="shop__offers">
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

      <div className="shop__footer">
        <div className="shop__odds">
          {TIERS.map((tier) => (
            <span key={tier} className="shop__odd">
              <img
                className="shop__ball"
                src={`assets/fx/pokeball-${tier}.png`}
                alt=""
              />
              {odds[tier]}%
            </span>
          ))}
        </div>
        <div className="shop__reroll">
          <MenuButton onClick={() => state.rerollShop()}>Reroll</MenuButton>
        </div>
        <span className="shop__gold bw-text">
          <img className="shop__ball" src="assets/fx/pokeball-1.png" alt="" />
          {player.gold}
        </span>
      </div>
    </Panel>
  );
});
