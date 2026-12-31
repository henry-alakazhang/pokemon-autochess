import type {
  ModifiableStat,
  PokemonEffect,
} from '../../objects/pokemon.object';

export interface Item {
  readonly name: ItemName;
  readonly displayName: string;
  readonly description: string;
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
