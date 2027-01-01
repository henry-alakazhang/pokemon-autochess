import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { itemData, ItemName } from '../../../core/data/item.model';
import type { GameState } from '../../../core/game-state';
import {
  getLocationForCoordinates,
  ITEM_BAG,
} from '../../../scenes/game/board-layout';
import type { Coords } from '../../../scenes/game/combat/combat.helpers';
import { useDrag } from '../useDrag';
import './ItemBag.css';

const MIN_SLOTS = 12;

interface BagItemProps {
  name: ItemName;
  canEquip: boolean;
  onDrop: (point: Coords) => void;
  /** Called with the pointer position in the window */
  onShowInfo: (x: number, y: number) => void;
}

function BagItem({ name, canEquip, onDrop, onShowInfo }: BagItemProps) {
  const { drag, dragProps, cancelDrag } = useDrag({
    disabled: !canEquip,
    onDrop,
  });
  return (
    <img
      className={`item-bag__item ${canEquip ? 'item-bag__item--usable' : ''} ${drag ? 'item-bag__item--held' : ''}`}
      src={`assets/fx/items/${name}.png`}
      alt={itemData[name].displayName}
      style={
        drag && {
          left: drag.point.x - ITEM_BAG.left,
          top: drag.point.y - ITEM_BAG.top,
        }
      }
      {...dragProps}
      onContextMenu={(event) => {
        cancelDrag();
        onShowInfo(event.clientX, event.clientY);
      }}
    />
  );
}

interface ItemInfo {
  index: number;
  /** Pointer position in the window */
  x: number;
  y: number;
}

interface Props {
  state: GameState;
}

export const ItemBag = observer(function ItemBag({ state }: Props) {
  const [info, setInfo] = useState<ItemInfo>();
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

  const equip = (index: number, point: Coords) => {
    const location = getLocationForCoordinates(point);
    const pokemon = location && humanPlayer.at(location);
    if (pokemon) {
      humanPlayer.equipItem(index, pokemon.id);
    }
  };

  return (
    <div
      className="item-bag"
      style={ITEM_BAG}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="item-bag__slots">
        {Array.from({ length: Math.max(MIN_SLOTS, items.length) }, (_, i) => (
          <div key={i} className="item-bag__slot">
            {items[i] && (
              <BagItem
                name={items[i]}
                canEquip={canEquip}
                onDrop={(point) => equip(i, point)}
                onShowInfo={(x, y) => setInfo({ index: i, x, y })}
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
