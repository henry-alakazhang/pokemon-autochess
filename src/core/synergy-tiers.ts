import type { Category } from './game.model';

export interface SynergyTiers {
  /** Amount of synergy required to trigger different levels */
  readonly thresholds: number[];
  /** If true, thresholds are exact matches (==) instead of minimum thresholds (>=) */
  readonly isExactThreshold?: boolean;
}

export const synergyTiers: Record<Category, SynergyTiers> = {
  normal: { thresholds: [3, 6] },
  fire: { thresholds: [2, 4, 6] },
  fighting: { thresholds: [2, 4] },
  water: { thresholds: [1, 2, 3, 4, 5] },
  flying: { thresholds: [2, 4, 6] },
  grass: { thresholds: [2, 3, 4] },
  poison: { thresholds: [3, 5] },
  electric: { thresholds: [2, 4] },
  ground: { thresholds: [2, 4] },
  psychic: { thresholds: [2, 3, 4] },
  rock: { thresholds: [2, 4, 6] },
  ice: { thresholds: [2, 3] },
  bug: { thresholds: [3] },
  dragon: { thresholds: [3] },
  ghost: { thresholds: [2, 4, 6] },
  dark: { thresholds: [2, 4, 6] },
  steel: { thresholds: [3, 5] },
  fairy: { thresholds: [2, 3] },
  sweeper: { thresholds: [2, 4, 6] },
  'revenge killer': { thresholds: [2, 4] },
  wallbreaker: { thresholds: [2, 4] },
  'hazard setter': { thresholds: [1, 4], isExactThreshold: true },
  'bulky attacker': { thresholds: [2, 4, 6] },
  wall: { thresholds: [2, 4, 6] },
  disruptor: { thresholds: [2, 3] },
  support: { thresholds: [2, 3] },
  pivot: { thresholds: [3] },
  utility: { thresholds: [2, 3, 4] },
};

export function getSynergyTier(synergy: SynergyTiers, count: number) {
  const { thresholds, isExactThreshold } = synergy;

  if (isExactThreshold) {
    // For exact matching, find the index of count in thresholds
    const index = thresholds.indexOf(count);
    // Return tier (index + 1) if found, or 0 if not found
    return index !== -1 ? index + 1 : 0;
  }

  // Standard threshold behavior (>= matching)
  let tier = thresholds.findIndex((threshold) => count < threshold);
  // if tier is -1, it means it's beyond the max
  if (tier === -1) {
    tier = thresholds.length;
  }
  return tier;
}

export function getNextThreshold(synergy: SynergyTiers, count: number) {
  const { thresholds, isExactThreshold } = synergy;

  if (isExactThreshold) {
    // For exact thresholds, find nearest value below (this is the easiest criteria to meet)
    let nextThreshold = thresholds[0];
    for (const threshold of thresholds) {
      if (threshold <= count && threshold > nextThreshold) {
        nextThreshold = threshold;
      }
    }
    return nextThreshold;
  } else {
    // Standard threshold behaviour: tier starts at 1, so next threshold is just that entry.
    return (
      thresholds[getSynergyTier(synergy, count)] ??
      // tier can be `thresholds.length`, in which case it should be max.
      thresholds[thresholds.length - 1]
    );
  }
}
