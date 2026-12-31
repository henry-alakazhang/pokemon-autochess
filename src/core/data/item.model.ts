import type {
  ModifiableStat,
  PokemonEffect,
} from '../../objects/pokemon.object';

export interface Item {
  readonly name: ItemName;
  readonly displayName: string;
  readonly description: string;
  /** The AI gives this item to Pokemon that have this as their best stat */
  readonly bestStat?: ModifiableStat;
  // onRoundEnd only exists for synergies
  readonly effect: Omit<PokemonEffect, 'onRoundEnd'>;
}

function createStatBerry<T extends string>(
  name: T,
  displayName: string,
  stat: ModifiableStat,
  statName: string
) {
  return {
    name,
    displayName,
    // TODO: placeholder text
    description: `+1 ${statName}`,
    bestStat: stat,
    effect: {
      onRoundStart: ({ self }) => self.changeStats({ [stat]: +1 }),
    } satisfies Item['effect'],
  };
}

const rawItemData = {
  'liechi-berry': createStatBerry(
    'liechi-berry',
    'Liechi Berry',
    'attack',
    'Attack'
  ),
  'ganlon-berry': createStatBerry(
    'ganlon-berry',
    'Ganlon Berry',
    'defense',
    'Defense'
  ),
  'petaya-berry': createStatBerry(
    'petaya-berry',
    'Petaya Berry',
    'specAttack',
    'Sp. Atk'
  ),
  'apicot-berry': createStatBerry(
    'apicot-berry',
    'Apicot Berry',
    'specDefense',
    'Sp. Def'
  ),
  'salac-berry': createStatBerry(
    'salac-berry',
    'Salac Berry',
    'speed',
    'Speed'
  ),
} as const;

/** Same trick as rawPokemonData: define the ItemName type based on the raw data entries */
export type ItemName = keyof typeof rawItemData;
export const itemData: { readonly [k in ItemName]: Item } = rawItemData;

export type ItemTier = 1 | 2 | 3;

const statBerries: ItemName[] = [
  'liechi-berry',
  'ganlon-berry',
  'petaya-berry',
  'apicot-berry',
  'salac-berry',
];

/** Items that can show up in the PokeMart */
// TODO: give each tier its own items
export const itemPools: { readonly [tier in ItemTier]: readonly ItemName[] } = {
  1: statBerries,
  2: statBerries,
  3: statBerries,
};

/** Cost of the first, second and third item bought from the same PokeMart */
export const itemCosts: { readonly [tier in ItemTier]: readonly number[] } = {
  1: [0, 3, 6],
  2: [0, 4, 8],
  3: [0, 5, 10],
};
