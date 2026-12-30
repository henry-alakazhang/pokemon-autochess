import type {
  ModifiableStat,
  PokemonObject,
} from '../../objects/pokemon.object';
import type { Coords } from '../../scenes/game/combat/combat.helpers';
import type { Effect } from './game.model';

export interface Item {
  readonly displayName: string;
  readonly description: string;
  /** Applies to the holder for the whole fight */
  readonly effect: Effect<{ self: PokemonObject; selfCoords: Coords }>;
}

function createStatBerry(
  displayName: string,
  stat: ModifiableStat,
  statName: string
): Item {
  return {
    displayName,
    // TODO: placeholder text
    description: `+1 ${statName}`,
    effect: {
      onRoundStart: ({ self }) => self.changeStats({ [stat]: +1 }),
    },
  };
}

export const statBerries = {
  'liechi-berry': createStatBerry('Liechi Berry', 'attack', 'Attack'),
  'ganlon-berry': createStatBerry('Ganlon Berry', 'defense', 'Defense'),
  'petaya-berry': createStatBerry('Petaya Berry', 'specAttack', 'Sp. Atk'),
  'apicot-berry': createStatBerry('Apicot Berry', 'specDefense', 'Sp. Def'),
  'salac-berry': createStatBerry('Salac Berry', 'speed', 'Speed'),
};

export const statBerryNames = Object.keys(
  statBerries
) as (keyof typeof statBerries)[];

/** Also the names of the icons in assets/fx/items */
export type ItemName = keyof typeof statBerries;

export const itemData: { readonly [k in ItemName]: Item } = {
  ...statBerries,
};
