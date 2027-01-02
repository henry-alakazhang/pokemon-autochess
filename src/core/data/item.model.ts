import type {
  FlatStats,
  ModifiableStat,
  PokemonEffect,
  PokemonObject,
} from '../../objects/pokemon.object';
import {
  type Coords,
  mapPokemonCoords,
} from '../../scenes/game/combat/combat.helpers';
import type { CombatScene } from '../../scenes/game/combat/combat.scene';
import { getBonusStat } from './pokemon.helpers';
import {
  ATTACK_GROWTH,
  HP_GROWTH,
  type Pokemon,
  pokemonData,
} from './pokemon.model';

interface ItemDetails {
  readonly displayName: string;
  /** Doesn't include the stats */
  readonly description: string;
  readonly stats?: FlatStats;
  /** The AI gives this item to Pokemon that have this as their best stat */
  readonly bestStat?: ModifiableStat;
  // onRoundEnd only exists for synergies
  readonly effect: Omit<PokemonEffect, 'onRoundEnd'>;
}

export interface Item extends ItemDetails {
  readonly name: ItemName;
}

/**
 * How much of each stat is worth 1 point. Regular items should have around 3 or 4 points,
 * and less if their effect is strong.
 *
 * HP and attacks grow with each evolution, like they do for Pokemon.
 */
const STAT_POINT = {
  maxHP: 80,
  attack: 10,
  specAttack: 10,
  defense: 20,
  specDefense: 20,
  speed: 15,
  ppPerSecond: 0.5,
} as const satisfies Required<FlatStats>;

function statPoints(points: FlatStats): FlatStats {
  return Object.fromEntries(
    Object.entries(points).map(([stat, amount]) => [
      stat,
      amount * STAT_POINT[stat as keyof FlatStats],
    ])
  );
}

interface Surroundings {
  board: CombatScene['board'];
  self: PokemonObject;
  selfCoords: Coords;
}

/** Everyone in the 8 tiles around a Pokemon */
function getAdjacent({ board, selfCoords }: Surroundings) {
  return mapPokemonCoords(board)
    .filter(
      ({ x, y }) =>
        Math.max(Math.abs(x - selfCoords.x), Math.abs(y - selfCoords.y)) === 1
    )
    .map(({ pokemon }) => pokemon);
}

const getAdjacentEnemies = (surroundings: Surroundings) =>
  getAdjacent(surroundings).filter(
    ({ side }) => side !== surroundings.self.side
  );

const getAdjacentAllies = (surroundings: Surroundings) =>
  getAdjacent(surroundings).filter(
    ({ side }) => side === surroundings.self.side
  );

/** Lowers a stat by 1 stage for a while. Doesn't stack with itself, even from other holders. */
function lowerStat(
  scene: CombatScene,
  target: PokemonObject,
  stat: 'defense' | 'specDefense',
  duration: number
) {
  const name = `item-lowered-${stat}`;
  if (target.effects[name] || target.status.statusImmunity) {
    return;
  }
  target.addEffect({ name, isNegative: true }, Infinity);
  target.changeStats({ [stat]: -1 });
  scene.time.delayedCall(duration, () => {
    delete target.effects[name];
    target.changeStats({ [stat]: +1 });
  });
}

/** Runs once in the fight, the first time that the holder is under a fraction of its HP */
function whenBelowHP(
  fraction: number,
  trigger: (config: Surroundings & { scene: CombatScene }) => void
) {
  const check = (config: Surroundings & { scene: CombatScene }) => {
    const { self } = config;
    if (
      !self.itemState &&
      self.currentHP > 0 &&
      self.currentHP < self.maxHP * fraction
    ) {
      self.itemState = 1;
      trigger(config);
    }
  };
  // The timer is for damage that isn't a hit, like poison
  return { onBeingHit: check, onTimer: check } satisfies Item['effect'];
}

const isBelowHP = ({ currentHP, maxHP }: PokemonObject, fraction: number) =>
  currentHP < maxHP * fraction;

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

  // TODO: placeholder text for everything below, taken from the design doc

  /* Defensive */
  'chilan-berry': {
    name: 'chilan-berry',
    displayName: 'Chilan Berry',
    description: 'Reduces damage taken from first move',
    stats: statPoints({ maxHP: 1, defense: 1, specDefense: 1 }),
    bestStat: 'defense',
    effect: {
      // itemState is when it stops working, so moves that hit many times only count once
      calculateDamage: ({ self, defender, baseAmount, flags }) =>
        self === defender &&
        !flags.isAttack &&
        (!self.itemState || self.scene.time.now < self.itemState)
          ? baseAmount * 0.4
          : baseAmount,
      onBeingHit: ({ self, scene, flags }) => {
        if (!flags.isAttack && !self.itemState) {
          self.itemState = scene.time.now + 1000;
        }
      },
    },
  },
  'flame-orb': {
    name: 'flame-orb',
    displayName: 'Flame Orb',
    description: 'Applies burn to nearby enemies',
    stats: statPoints({ maxHP: 2, specDefense: 1 }),
    bestStat: 'specDefense',
    effect: {
      onTimer: ({ self: holder, ...config }) => {
        for (const enemy of getAdjacentEnemies({ self: holder, ...config })) {
          enemy.addEffect(
            {
              name: 'burn',
              isNegative: true,
              onTimer: ({ self, scene }) =>
                scene.causeDamage(
                  holder,
                  self,
                  { trueDamage: Math.round(self.maxHP * 0.012) },
                  { triggerEvents: false }
                ),
            },
            3000
          );
        }
      },
    },
  },
  leftovers: {
    name: 'leftovers',
    displayName: 'Leftovers',
    description: 'Heals over time',
    stats: statPoints({ maxHP: 3 }),
    bestStat: 'defense',
    effect: {
      onTimer: ({ self }) => {
        self.heal(self.maxHP * 0.02);
      },
    },
  },
  'rocky-helmet': {
    name: 'rocky-helmet',
    displayName: 'Rocky Helmet',
    description: 'Damages adjacent enemies when attacked',
    stats: statPoints({ maxHP: 1, defense: 2 }),
    bestStat: 'defense',
    effect: {
      onBeingHit: ({ self, flags, scene, ...config }) => {
        if (flags.isAttack) {
          scene.causeAOEDamage(
            self,
            getAdjacentEnemies({ self, ...config }),
            { damage: self.maxHP * 0.02, defenseStat: 'defense' },
            { triggerEvents: false, canCrit: false }
          );
        }
      },
    },
  },
  'kings-rock': {
    name: 'kings-rock',
    displayName: "King's Rock",
    description: 'Briefly stuns adjacent enemies on cast',
    stats: statPoints({ defense: 2, specDefense: 2 }),
    bestStat: 'specDefense',
    effect: {
      onMoveUse: (config) => {
        for (const enemy of getAdjacentEnemies(config)) {
          enemy.addStatus('paralyse', 1500);
        }
      },
    },
  },
  'metal-coat': {
    name: 'metal-coat',
    displayName: 'Metal Coat',
    description: 'Extra Def at start of combat',
    stats: statPoints({ defense: 2, specDefense: 2 }),
    bestStat: 'defense',
    effect: {
      onRoundStart: ({ self }) =>
        self.changeStats({ defense: +1, specDefense: +1 }),
    },
  },
  'hard-stone': {
    name: 'hard-stone',
    displayName: 'Hard Stone',
    description: 'Shields adjacent units at combat start',
    stats: statPoints({ maxHP: 1, defense: 2 }),
    bestStat: 'defense',
    effect: {
      onRoundStart: (config) => {
        for (const ally of [config.self, ...getAdjacentAllies(config)]) {
          ally.applyShield(Math.round(ally.maxHP * 0.15));
        }
      },
    },
  },
  'never-melt-ice': {
    name: 'never-melt-ice',
    displayName: 'Never-Melt Ice',
    description: 'Gains a shield every 5 seconds in combat',
    stats: statPoints({ maxHP: 2, specDefense: 1 }),
    bestStat: 'specDefense',
    effect: {
      onTimer: ({ self, time }) => {
        if (time % 5 === 0) {
          self.applyShield(Math.round(self.maxHP * 0.1));
        }
      },
    },
  },

  /* Offensive */
  'lucky-punch': {
    name: 'lucky-punch',
    displayName: 'Lucky Punch',
    description: 'Spell crit (physical)',
    stats: statPoints({ attack: 3 }),
    bestStat: 'attack',
    effect: {
      onRoundStart: ({ self }) => {
        self.critRate += 0.35;
        self.moveCritStat = 'defense';
      },
    },
  },
  'scope-lens': {
    name: 'scope-lens',
    displayName: 'Scope Lens',
    description: 'Spell crit (special)',
    stats: statPoints({ specAttack: 3 }),
    bestStat: 'specAttack',
    effect: {
      onRoundStart: ({ self }) => {
        self.critRate += 0.35;
        self.moveCritStat = 'specDefense';
      },
    },
  },
  'muscle-band': {
    name: 'muscle-band',
    displayName: 'Muscle Band',
    description: 'Raises Atk at start of combat',
    stats: statPoints({ attack: 3 }),
    bestStat: 'attack',
    effect: { onRoundStart: ({ self }) => self.changeStats({ attack: +1 }) },
  },
  'wise-glasses': {
    name: 'wise-glasses',
    displayName: 'Wise Glasses',
    description: 'Raises SpAtk at start of combat',
    stats: statPoints({ specAttack: 3 }),
    bestStat: 'specAttack',
    effect: {
      onRoundStart: ({ self }) => self.changeStats({ specAttack: +1 }),
    },
  },
  'loaded-dice': {
    name: 'loaded-dice',
    displayName: 'Loaded Dice',
    description: 'Raises attack every 4 attacks',
    stats: statPoints({ attack: 1, speed: 2 }),
    bestStat: 'speed',
    effect: {
      onHit: ({ self, flags }) => {
        if (flags.isAttack) {
          self.itemState++;
          if (self.itemState % 4 === 0) {
            self.changeStats({ attack: +1 });
          }
        }
      },
    },
  },
  metronome: {
    name: 'metronome',
    displayName: 'Metronome',
    description: 'Raises SpAtk on cast',
    stats: statPoints({ specAttack: 1, speed: 2 }),
    bestStat: 'speed',
    effect: { onMoveUse: ({ self }) => self.changeStats({ specAttack: +1 }) },
  },
  'float-stone': {
    name: 'float-stone',
    displayName: 'Float Stone',
    description: '',
    stats: statPoints({ attack: 2, specAttack: 2, speed: 2 }),
    bestStat: 'speed',
    effect: {},
  },
  'throat-spray': {
    name: 'throat-spray',
    displayName: 'Throat Spray',
    // TODO: needs an effect
    description: '',
    stats: statPoints({ maxHP: 1, specAttack: 2 }),
    bestStat: 'specAttack',
    effect: {},
  },
  'black-glasses': {
    name: 'black-glasses',
    displayName: 'Black Glasses',
    description: 'Bonus damage against targets with more HP',
    stats: statPoints({ attack: 3, specAttack: 3 }),
    bestStat: 'attack',
    effect: {
      calculateDamage: ({ self, attacker, defender, baseAmount }) =>
        self === attacker && defender.maxHP > self.maxHP
          ? baseAmount * 1.25
          : baseAmount,
    },
  },
  'black-belt': {
    name: 'black-belt',
    displayName: 'Black Belt',
    description: 'More basic attack damage',
    stats: statPoints({ attack: 2, speed: 1 }),
    bestStat: 'attack',
    effect: {
      calculateDamage: ({ self, attacker, flags, baseAmount }) =>
        self === attacker && flags.isAttack ? baseAmount * 1.4 : baseAmount,
    },
  },
  'twisted-spoon': {
    name: 'twisted-spoon',
    displayName: 'Twisted Spoon',
    description: 'More damage against further-away targets',
    stats: statPoints({ specAttack: 2, speed: 1 }),
    bestStat: 'specAttack',
    effect: {
      calculateDamage: ({ self, attacker, distance, baseAmount }) =>
        self === attacker ? baseAmount * (1 + 0.08 * distance) : baseAmount,
    },
  },

  /* Offensive, for melee Pokemon */
  'lum-berry': {
    name: 'lum-berry',
    displayName: 'Lum Berry',
    description: 'Immune to statuses for first 10 seconds',
    stats: statPoints({ maxHP: 2, speed: 2 }),
    bestStat: 'speed',
    effect: {
      onRoundStart: ({ self }) => {
        self.purgeNegativeStatuses();
        self.addStatus('statusImmunity', 10_000);
      },
    },
  },
  'shell-bell': {
    name: 'shell-bell',
    displayName: 'Shell Bell',
    description: 'Heals as % of damage dealt',
    stats: statPoints({ attack: 3, specAttack: 3 }),
    bestStat: 'attack',
    effect: {
      onHit: ({ self, damage }) => {
        self.heal(damage * 0.2);
      },
    },
  },
  'sitrus-berry': {
    name: 'sitrus-berry',
    displayName: 'Sitrus Berry',
    description: 'Rapidly regens health first time falling below 50%',
    stats: statPoints({ defense: 2, specDefense: 2 }),
    bestStat: 'specDefense',
    effect: whenBelowHP(0.5, ({ self, scene }) => {
      scene.time.addEvent({
        delay: 500,
        repeat: 5,
        callback: () => self.heal(self.maxHP * 0.04),
      });
    }),
  },
  'shed-shell': {
    name: 'shed-shell',
    displayName: 'Shed Shell',
    description: 'Drops aggro and recovers HP in a pinch',
    stats: statPoints({ attack: 2, speed: 1 }),
    bestStat: 'speed',
    effect: whenBelowHP(0.4, ({ self }) => {
      self.addStatus('ignored', 2000);
      self.heal(self.maxHP * 0.2);
    }),
  },
  'miracle-seed': {
    name: 'miracle-seed',
    displayName: 'Miracle Seed',
    description: 'More damage dealt when above 50% HP, lifesteal below 50% HP',
    stats: statPoints({ maxHP: 1, specAttack: 2 }),
    bestStat: 'specAttack',
    effect: {
      calculateDamage: ({ self, attacker, baseAmount }) =>
        self === attacker && !isBelowHP(self, 0.5)
          ? baseAmount * 1.15
          : baseAmount,
      onHit: ({ self, damage }) => {
        if (isBelowHP(self, 0.5)) {
          self.heal(damage * 0.2);
        }
      },
    },
  },

  /* Utility */
  'quick-claw': {
    name: 'quick-claw',
    displayName: 'Quick Claw',
    description: 'Extra base PP',
    stats: statPoints({ maxHP: 2, speed: 1 }),
    bestStat: 'speed',
    effect: {
      onRoundStart: ({ self }) => {
        self.addPP(6).redrawBars();
      },
    },
  },
  'power-herb': {
    name: 'power-herb',
    displayName: 'Power Herb',
    description: 'Starts with a shield and extra base PP',
    stats: statPoints({ attack: 2, specAttack: 2 }),
    bestStat: 'specAttack',
    effect: {
      onRoundStart: ({ self }) => {
        self.applyShield(Math.round(self.maxHP * 0.15));
        self.addPP(4).redrawBars();
      },
    },
  },
  'starf-berry': {
    name: 'starf-berry',
    displayName: 'Starf Berry',
    description: 'Sharply raises best stat after falling below 50%',
    stats: statPoints({ maxHP: 3 }),
    bestStat: 'attack',
    effect: whenBelowHP(0.5, ({ self }) =>
      self.changeStats({ [getBonusStat(pokemonData[self.name])]: +2 })
    ),
  },
  magnet: {
    name: 'magnet',
    displayName: 'Magnet',
    description: 'Grants adjacent allies starting PP',
    stats: statPoints({ ppPerSecond: 2 }),
    effect: {
      onRoundStart: (config) => {
        for (const ally of getAdjacentAllies(config)) {
          ally.addPP(6).redrawBars();
        }
      },
    },
  },
  'dragon-scale': {
    name: 'dragon-scale',
    displayName: 'Dragon Scale',
    description:
      'Increases PP gained and restores a little PP after move usage',
    stats: statPoints({ maxHP: 2, defense: 1 }),
    bestStat: 'defense',
    effect: {
      onRoundStart: ({ self }) => {
        self.ppGain += 0.4;
      },
      onMoveUse: ({ self }) => {
        self.addPP(3).redrawBars();
      },
    },
  },
  'poison-barb': {
    name: 'poison-barb',
    displayName: 'Poison Barb',
    description: 'Lowers Def of adjacent enemies',
    stats: statPoints({ attack: 2, defense: 2 }),
    bestStat: 'attack',
    effect: {
      onTimer: ({ scene, ...config }) => {
        for (const enemy of getAdjacentEnemies(config)) {
          lowerStat(scene, enemy, 'defense', 3000);
        }
      },
    },
  },
  'mystic-water': {
    name: 'mystic-water',
    displayName: 'Mystic Water',
    description: 'Lowers SpDef of enemies hit',
    stats: statPoints({ specAttack: 2, specDefense: 1 }),
    bestStat: 'specAttack',
    effect: {
      onHit: ({ scene, defender }) =>
        lowerStat(scene, defender, 'specDefense', 4000),
    },
  },
} as const satisfies { [k: string]: ItemDetails & { name: string } };

/** Same trick as rawPokemonData: define the ItemName type based on the raw data entries */
export type ItemName = keyof typeof rawItemData;
export const itemData: { readonly [k in ItemName]: Item } = rawItemData;

/** The stats that an item gives to a Pokemon of a certain stage */
export function getItemStats(
  item: ItemName,
  stage: Pokemon['stage'] = 1
): FlatStats {
  const { stats = {} } = itemData[item];
  const grow = (amount = 0, growth: number) =>
    Math.round(amount * growth ** (stage - 1));
  return {
    ...stats,
    maxHP: grow(stats.maxHP, HP_GROWTH),
    attack: grow(stats.attack, ATTACK_GROWTH),
    specAttack: grow(stats.specAttack, ATTACK_GROWTH),
  };
}

const STAT_NAMES: { readonly [k in keyof FlatStats]-?: string } = {
  maxHP: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  specAttack: 'Sp. Atk',
  specDefense: 'Sp. Def',
  speed: 'Speed',
  ppPerSecond: 'PP per second',
};

/** eg. +100 HP, +20 Defense */
export function describeItemStats(item: ItemName, stage?: Pokemon['stage']) {
  return Object.entries(getItemStats(item, stage))
    .filter(([, amount]) => amount)
    .map(
      ([stat, amount]) => `+${amount} ${STAT_NAMES[stat as keyof FlatStats]}`
    )
    .join(', ');
}

export type ItemTier = 1 | 2 | 3;

const regularItems: ItemName[] = [
  'chilan-berry',
  'flame-orb',
  'leftovers',
  'rocky-helmet',
  'kings-rock',
  'metal-coat',
  'hard-stone',
  'never-melt-ice',
  'lucky-punch',
  'scope-lens',
  'muscle-band',
  'wise-glasses',
  'loaded-dice',
  'metronome',
  'float-stone',
  'throat-spray',
  'black-glasses',
  'black-belt',
  'twisted-spoon',
  'lum-berry',
  'shell-bell',
  'sitrus-berry',
  'shed-shell',
  'miracle-seed',
  'quick-claw',
  'power-herb',
  'starf-berry',
  'magnet',
  'dragon-scale',
  'poison-barb',
  'mystic-water',
];

/** Items that can show up in the PokeMart */
// TODO: give tiers 2 and 3 their own items
export const itemPools: { readonly [tier in ItemTier]: readonly ItemName[] } = {
  1: regularItems,
  2: regularItems,
  3: regularItems,
};

/** Cost of the first, second and third item bought from the same PokeMart */
export const itemCosts: { readonly [tier in ItemTier]: readonly number[] } = {
  1: [0, 3, 6],
  2: [0, 4, 8],
  3: [0, 5, 10],
};
