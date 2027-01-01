import { observer } from 'mobx-react-lite';
import { PointerEvent, useRef, useState } from 'react';
import { pokemonData, PokemonName } from '../../../core/data/pokemon.model';
import type { GameState } from '../../../core/game-state';
import { getBaseTexture } from '../../../helpers';
import { PartySlot } from '../../components/PartySlot';
import { PokeballIcon } from '../../components/PokeballIcon';
import './Shop.css';

const TIERS = [1, 2, 3, 4, 5] as const;
const CARD_WIDTH = 158;
const CARD_HEIGHT = 112;
/** How far the pointer moves before it's a drag and not a click */
const DRAG_DISTANCE = 8;

interface ShopCardProps {
  name: PokemonName;
  /** The player already has one, so it gets the highlighted slot colour */
  owned: boolean;
  onBuy: () => void;
}

function ShopCard({ name, owned, onBuy }: ShopCardProps) {
  const pokemon = pokemonData[name];
  /** Where the pointer went down, while it's held */
  const start = useRef<{ x: number; y: number }>(undefined);
  const wasDragged = useRef(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>();

  const letGo = () => {
    start.current = undefined;
    setOffset(undefined);
  };

  const drop = ({ currentTarget, clientX, clientY }: PointerEvent) => {
    const bar = currentTarget
      .closest('.game-hud__bottom')!
      .getBoundingClientRect();
    const isOutside =
      clientX < bar.left ||
      clientX > bar.right ||
      clientY < bar.top ||
      clientY > bar.bottom;
    if (offset && isOutside) {
      onBuy();
    }
    letGo();
  };

  return (
    <PartySlot
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      selected={owned}
      data-dragging={offset && true}
      style={offset && { translate: `${offset.x}px ${offset.y}px` }}
      onPointerDown={(event) => {
        wasDragged.current = false;
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = { x: event.clientX, y: event.clientY };
        }
      }}
      onPointerMove={({ clientX, clientY }) => {
        if (!start.current) {
          return;
        }
        const x = clientX - start.current.x;
        const y = clientY - start.current.y;
        if (offset || Math.hypot(x, y) >= DRAG_DISTANCE) {
          wasDragged.current = true;
          setOffset({ x, y });
        }
      }}
      onPointerUp={drop}
      onPointerCancel={letGo}
      // The browser's own image dragging would cancel ours
      onDragStart={(event) => event.preventDefault()}
      onClick={() => {
        // Letting go of a drag also counts as a click
        if (wasDragged.current) {
          wasDragged.current = false;
          return;
        }
        onBuy();
      }}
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
              onBuy={() => player.buyPokemon(index)}
            />
          )}
        </li>
      ))}
    </ul>
  );
});
