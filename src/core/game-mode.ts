import type { Coords } from '../scenes/game/combat/combat.helpers';
import type { Player } from './player';
import type { Pokemon, PokemonName } from './data/pokemon.model';

export interface Level {
  /** Amount of Pokemon that can be placed on the board at this level */
  readonly teamSize: number;
  /** Amount of bonus slots available (Pokemon applies traits but doesn't join combat) */
  readonly bonusSlots?: number;
  /** Amount of experience needed to reach next level. */
  readonly expToLevel?: number;
  /**
   * Odds of each tier of Pokemon in the shop at this level.
   * 6-element array to allow for direct indexing using Pokemon tier.
   **/
  readonly shopOdds: [0, number, number, number, number, number];
}

/**
 * Default levelling cadence
 *
 * Odd levels = team size increase / slight shop odds change
 *
 * Even levels = new tier of Pokemon / significant shop odds change
 */
export const DEFAULT_LEVELS: Level[] = [
  { teamSize: 2, expToLevel: 2, shopOdds: [0, 80, 20, 0, 0, 0] },
  { teamSize: 3, expToLevel: 2, shopOdds: [0, 75, 25, 0, 0, 0] },
  { teamSize: 3, expToLevel: 6, shopOdds: [0, 55, 30, 15, 0, 0] },
  { teamSize: 4, expToLevel: 14, shopOdds: [0, 45, 35, 20, 0, 0] },
  { teamSize: 4, expToLevel: 14, shopOdds: [0, 33, 40, 24, 3, 0] },
  { teamSize: 5, expToLevel: 26, shopOdds: [0, 28, 36, 28, 8, 0] },
  { teamSize: 5, expToLevel: 26, shopOdds: [0, 21, 26, 35, 16, 2] },
  { teamSize: 6, expToLevel: 36, shopOdds: [0, 17, 23, 33, 21, 6] },
  { teamSize: 6, expToLevel: 54, shopOdds: [0, 10, 16, 26, 34, 14] },
  {
    teamSize: 6,
    bonusSlots: 1,
    expToLevel: 44,
    shopOdds: [0, 8, 14, 25, 33, 20],
  },
  {
    teamSize: 6,
    bonusSlots: 1,
    expToLevel: undefined,
    shopOdds: [0, 5, 10, 20, 30, 35],
  },
];

export const DEFAULT_EXP = {
  roundGain: 2,
  buyCost: 4,
  buyGain: 4,
};

export const DEFAULT_SHOP_POOL = {
  1: 27,
  2: 24,
  3: 21,
  4: 18,
  5: 15,
};

/**
 * A representation of a game mode, with all its options
 */
export interface GameMode {
  /** Debug name. */
  readonly name: string;
  /** The set of stages (which are made up of rounds) */
  readonly stages: Stage[];
  /**
   * Details of each player level.
   * Levels start at 0 for index convenience.
   */
  readonly levels: Level[];
  /**
   * The number of Pokemon in the shop pool for each tier.
   */
  readonly shopPool: {
    [tier in Pokemon['tier']]: number;
  };
  /** Starting player gold */
  readonly startingGold: number;

  /**
   * Default values of EXP gains. Empty for autoleveled game modes
   * TODO: enforce that autolevels are OFF if exp is allowed
   */
  readonly exp?: {
    readonly roundGain: number;
    readonly buyCost: number;
    readonly buyGain: number;
  };

  /** Whether the game mode has opposing players */
  readonly isPVE?: boolean;
}

export type NeutralRound = {
  readonly name: string;
  readonly board: ReadonlyArray<{
    readonly name: PokemonName;
    readonly location: Coords;
  }>;
};

export interface Stage {
  /** Number of rounds to play through (1-1, 1-2, etc) */
  readonly rounds: number;
  /** Formula for damage at end of round */
  readonly damage: () => number;
  /** Formula for gold gain at end of round */
  readonly gold: (player: Player, won: boolean, streak: number) => number;
  readonly neutralRounds?: {
    [k: number]: NeutralRound;
  };
  /** Whether to automatically level the player at the start of the stage */
  readonly autolevel?: number;
  // TODO: add only when shop is there
  // readonly pokemarts: number[];
}

export function getHyperRollGameMode(): GameMode {
  const streakGold = (streak: number) => {
    if (streak > 5) {
      return 3;
    }
    if (streak > 4) {
      return 2;
    }
    if (streak > 2) {
      return 1;
    }
    return 0;
  };
  // function that creates a function that returns how much gold is earned
  const goldGainFunc = (base: number) => {
    // hyper roll gold gain - base amount + 2 gold for wins + streak gold
    // hyper roll has no interest.
    return (player: Player, won: boolean, streak: number) =>
      base + (won ? 2 : 0) + streakGold(streak);
  };

  return {
    name: 'hyper',
    stages: [
      {
        rounds: 1,
        damage: () => 5,
        gold: goldGainFunc(5),
        neutralRounds: {
          1: {
            name: 'Wild Rattata',
            board: [{ name: 'neutral_only_rattata', location: { x: 3, y: 3 } }],
          },
        },
      },
      {
        rounds: 1,
        damage: () => 5,
        gold: goldGainFunc(5),
        autolevel: 1,
        neutralRounds: {
          1: {
            name: 'Wild Rattata',
            board: [
              { name: 'neutral_only_rattata', location: { x: 0, y: 4 } },
              { name: 'neutral_only_rattata', location: { x: 2, y: 3 } },
              { name: 'neutral_only_rattata', location: { x: 3, y: 3 } },
              { name: 'neutral_only_rattata', location: { x: 5, y: 4 } },
            ],
          },
        },
      },
      { rounds: 1, damage: () => 5, autolevel: 2, gold: goldGainFunc(5) },
      { rounds: 2, damage: () => 10, autolevel: 3, gold: goldGainFunc(6) },
      { rounds: 2, damage: () => 10, autolevel: 4, gold: goldGainFunc(6) },
      { rounds: 3, damage: () => 15, autolevel: 5, gold: goldGainFunc(7) },
      { rounds: 3, damage: () => 15, autolevel: 6, gold: goldGainFunc(8) },
      { rounds: 4, damage: () => 20, autolevel: 7, gold: goldGainFunc(8) },
      { rounds: 4, damage: () => 20, autolevel: 8, gold: goldGainFunc(8) },
      { rounds: 5, damage: () => 25, autolevel: 9, gold: goldGainFunc(9) },
      { rounds: 5, damage: () => 25, autolevel: 10, gold: goldGainFunc(9) },
      // last section is sudden death. 99 damage, no gold - game must end!
      { rounds: 5, damage: () => 99, gold: () => 0 },
    ],
    levels: DEFAULT_LEVELS,
    shopPool: DEFAULT_SHOP_POOL,
    startingGold: 10,
  };
}

export function getDebugGameMode(): GameMode {
  return {
    name: 'debug',
    stages: [{ rounds: 99, damage: () => 1, gold: () => 50, autolevel: 5 }],
    levels: DEFAULT_LEVELS,
    exp: DEFAULT_EXP,
    shopPool: {
      1: 50,
      2: 50,
      3: 50,
      4: 50,
      5: 50,
    },
    startingGold: 50,
  };
}
