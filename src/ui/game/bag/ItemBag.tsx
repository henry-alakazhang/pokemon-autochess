import { observer } from 'mobx-react-lite';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { itemData } from '../../../core/data/item.model';
import type { GameState } from '../../../core/game-state';
import { ITEM_BAG } from '../../../scenes/game/board-layout';
import { getLocationForCoordinates } from '../../../scenes/game/game.scene';
import './ItemBag.css';

const MIN_SLOTS = 12;

interface HeldItem {
  index: number;
  /** Pointer position in the window */
  x: number;
  y: number;
}

interface Props {
  state: GameState;
}

export const ItemBag = observer(function ItemBag({ state }: Props) {
  const bag = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<HeldItem>();
  const [info, setInfo] = useState<HeldItem>();
  const { humanPlayer, viewedPlayer, phase } = state;
  const { items } = humanPlayer;
  const canEquip = phase === 'prep' && viewedPlayer === humanPlayer;

  useEffect(() => {
    if (!info) {
      return;
    }
    const close = () => setInfo(undefined);
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [info]);

  const infoItem = info && items[info.index];

  const drop = ({ clientX, clientY }: PointerEvent) => {
    setHeld(undefined);
    if (!held || !canEquip) {
      return;
    }
    const { left, top } = bag.current!.getBoundingClientRect();
    const location = getLocationForCoordinates({
      x: clientX - left + ITEM_BAG.left,
      y: clientY - top + ITEM_BAG.top,
    });
    const pokemon = location && humanPlayer.at(location);
    if (pokemon) {
      humanPlayer.equipItem(held.index, pokemon.id);
    }
  };

  return (
    <div
      ref={bag}
      className="item-bag"
      style={ITEM_BAG}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="item-bag__slots">
        {Array.from({ length: Math.max(MIN_SLOTS, items.length) }, (_, i) => (
          <div key={i} className="item-bag__slot">
            {items[i] && (
              <img
                className={`item-bag__item ${canEquip ? 'item-bag__item--usable' : ''} ${held?.index === i ? 'item-bag__item--held' : ''}`}
                src={`assets/fx/items/${items[i]}.png`}
                alt={itemData[items[i]].displayName}
                draggable={false}
                style={
                  held?.index === i ? { left: held.x, top: held.y } : undefined
                }
                onPointerDown={(event) => {
                  if (event.button !== 0 || !canEquip) {
                    return;
                  }
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setHeld({ index: i, x: event.clientX, y: event.clientY });
                }}
                onPointerMove={(event) =>
                  held &&
                  setHeld({ ...held, x: event.clientX, y: event.clientY })
                }
                onPointerUp={drop}
                onPointerCancel={() => setHeld(undefined)}
                onContextMenu={(event) => {
                  setHeld(undefined);
                  setInfo({ index: i, x: event.clientX, y: event.clientY });
                }}
              />
            )}
          </div>
        ))}
      </div>
      {infoItem && (
        <div className="item-bag__info" style={{ left: info.x, top: info.y }}>
          <img
            className="item-bag__info-icon"
            src={`assets/fx/items/${infoItem}.png`}
            alt=""
          />
          <div>
            {itemData[infoItem].displayName}
            <br />
            {itemData[infoItem].description}
          </div>
        </div>
      )}
    </div>
  );
});
