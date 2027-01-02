import { observer } from 'mobx-react-lite';
import { describeItemStats, itemData } from '../../../core/data/item.model';
import type { GameState } from '../../../core/game-state';
import type { ItemShop as ItemShopModel } from '../../../core/player';
import { PokeballIcon } from '../../components/PokeballIcon';
import './ItemShop.css';

interface Props {
  state: GameState;
  shop: ItemShopModel;
}

export const ItemShop = observer(function ItemShop({ state, shop }: Props) {
  const player = state.humanPlayer;
  const isOpen = state.phase === 'prep';

  return (
    <ul
      className={isOpen ? 'item-shop' : 'item-shop item-shop--closed'}
      inert={!isOpen}
    >
      {shop.items.map((item, index) => (
        <li key={index} className="item-shop__slot">
          {item && (
            <button
              type="button"
              className="item-shop__item"
              disabled={player.gold < player.getItemCost(item.tier)}
              onClick={() => player.buyItem(index)}
            >
              <span className="item-shop__icon">
                <img src={`assets/fx/items/${item.name}.png`} alt="" />
              </span>
              <span>
                {itemData[item.name].displayName}
                <span className="item-shop__details">
                  {describeItemStats(item.name)}
                  <br />
                  {itemData[item.name].description}
                </span>
              </span>
              <span className="item-shop__cost">
                {player.getItemCost(item.tier)}
                <PokeballIcon />
              </span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
});
