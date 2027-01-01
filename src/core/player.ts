import { getBonusStat } from './data/pokemon.helpers';
import { BENCH_SIZE, BOARD_WIDTH, MAX_BONUS_SLOTS } from './board-size';
import { comparer, computed, makeAutoObservable, reaction } from 'mobx';
import type { GameMode, Stage } from './game-mode';
import type { ShopPool } from './shop-pool';
import {
  type Category,
  getSynergyTier,
  type Spawn,
  synergyData,
} from './data/game.model';
import type { PokemonName } from './data/pokemon.model';
import {
  itemCosts,
  itemPools,
  type ItemName,
  type ItemTier,
} from './data/item.model';
import { getRandomInArray, isDefined } from '../helpers';

/** How much of its HP and best stat a Pokemon in a bonus slot gives to each Pokemon on the board */
const BONUS_STAT_SHARE = { 1: 0.1, 2: 0.15, 3: 0.2 };

export interface OwnedPokemon {
  readonly id: number;
  readonly name: PokemonName;
  item?: ItemName;
  /**
   * Which effect put this on the board, if it's not one of the player's own Pokemon.
   *
   * Spawned units can be moved around the board, but not sold, benched or given items. They
   * don't count for evolutions, synergies or the team size.
   */
  readonly spawnedBy?: string;
}

export type PokemonLocation =
  | { location: 'mainboard'; coords: { x: number; y: number } }
  | { location: 'sideboard'; index: number }
  | { location: 'bonusSlot'; index: number };

export interface Evolution {
  consumed: OwnedPokemon[];
  result: OwnedPokemon;
  location: PokemonLocation;
}

export interface Purchase {
  added: OwnedPokemon;
  index: number;
  evolutions: Evolution[];
}

export interface ItemShop {
  /** Items are removed as they're bought */
  items: Array<{ name: ItemName; tier: ItemTier } | undefined>;
  bought: number;
}

export class Player {
  hp = 100;
  gold: number;
  level: number;
  exp = 0;
  streak = 0;
  synergyState = { steel: 0 };
  mainboard = Array.from({ length: BOARD_WIDTH }, () =>
    Array<OwnedPokemon | undefined>(BOARD_WIDTH).fill(undefined)
  );
  sideboard = Array<OwnedPokemon | undefined>(BENCH_SIZE).fill(undefined);
  /** Pokemon in here count for synergies, but not for the team size, and don't fight */
  bonusSlots = Array<OwnedPokemon | undefined>(MAX_BONUS_SLOTS).fill(undefined);
  /** Items in the bag, not including the ones that Pokemon are holding */
  items: ItemName[] = [];
  /** PokeMarts that are waiting to be visited. Only the first one is open */
  itemShops: ItemShop[] = [];
  currentShop = Array<PokemonName | undefined>(5).fill(undefined);
  /** Set while the AI is working out this player's turn */
  takingTurn = false;
  onEvolution?: (purchase: Purchase) => void;
  private nextId = 1;

  // "Static" values that can be modified by game stuff (eg. augments)
  rerollCost = 2;
  expRates?: {
    roundGain: number;
    buyGain: number;
    buyCost: number;
  };

  constructor(
    readonly playerName: string,
    readonly mode: GameMode,
    readonly pool: ShopPool
  ) {
    this.gold = mode.startingGold;
    this.level = mode.stages[0].autolevel ?? 0;

    // Load default values from game mode (if applicable)
    this.expRates = mode.exp;

    makeAutoObservable(this, {
      mode: false,
      pool: false,
      onEvolution: false,
      synergyMap: computed.struct,
    });

    // This also checks what's there already, as the AI clears its board before placing its team
    reaction(
      () => ({ wanted: this.spawns, current: this.spawnedUnits }),
      () => this.updateSpawns(),
      { equals: comparer.structural }
    );
  }

  get teamSize() {
    return this.mode.levels[this.level].teamSize;
  }

  /** How many of the bonus slots are open */
  get bonusSlotCount() {
    return this.mode.levels[this.level].bonusSlots ?? 0;
  }

  get expToLevel() {
    return this.expRates ? this.mode.levels[this.level].expToLevel : undefined;
  }

  levelUp() {
    if (this.level >= this.mode.levels.length - 1) {
      return;
    }

    this.level++;
    this.unlockItemShop();
  }

  setTakingTurn(takingTurn: boolean) {
    this.takingTurn = takingTurn;
  }

  gainGold(amount: number) {
    this.gold += amount;
  }

  /** The player's own Pokemon on the board */
  get deployed() {
    return this.mainboard
      .flat()
      .filter(isDefined)
      .filter((unit) => !unit.spawnedBy);
  }

  private get spawnedUnits() {
    return this.mainboard
      .flat()
      .filter(isDefined)
      .filter((unit) => unit.spawnedBy);
  }

  /** The units that effects want on the board, by the ID of what's spawning them */
  private get spawns() {
    const { pokemonData } = this.pool;
    const spawns: Record<string, Spawn> = {};
    for (const { category, count } of this.synergies) {
      synergyData[category]
        .getSpawns?.({ player: this, count })
        .forEach((spawn, index) => {
          spawns[`${category}-${index}`] = spawn;
        });
    }
    for (const unit of this.deployed) {
      pokemonData[unit.name].move
        ?.getSpawns?.({ player: this, self: unit })
        .forEach((spawn, index) => {
          spawns[`${unit.id}-${index}`] = { near: unit, ...spawn };
        });
    }
    return spawns;
  }

  private updateSpawns() {
    const { spawns } = this;
    for (const unit of this.spawnedUnits) {
      const wanted = spawns[unit.spawnedBy!];
      if (wanted?.name !== unit.name) {
        // If it's changed into something else, that goes in the same spot
        this.put(
          this.locate(unit.id)!,
          wanted && this.createSpawn(unit.spawnedBy!, wanted)
        );
      }
    }
    const current = new Set(this.spawnedUnits.map((unit) => unit.spawnedBy));
    for (const [spawnedBy, spawn] of Object.entries(spawns)) {
      if (current.has(spawnedBy)) {
        continue;
      }
      const near = spawn.near && this.locate(spawn.near.id);
      this.putNearest(
        near?.location === 'mainboard'
          ? near.coords
          : { x: BOARD_WIDTH / 2, y: BOARD_WIDTH / 2 },
        this.createSpawn(spawnedBy, spawn)
      );
    }
  }

  private createSpawn(spawnedBy: string, { name }: Spawn): OwnedPokemon {
    const id = this.nextId;
    this.nextId++;
    return { id, name, spawnedBy };
  }

  /** Puts a unit in the closest empty spot on the player's half of the board */
  private putNearest({ x, y }: { x: number; y: number }, unit: OwnedPokemon) {
    const [closest] = this.mainboard
      .flatMap((column, col) => column.map((_, row) => ({ x: col, y: row })))
      .filter(
        (spot) => spot.y >= BOARD_WIDTH / 2 && !this.mainboard[spot.x][spot.y]
      )
      .sort(
        (a, b) =>
          Math.abs(a.x - x) +
          Math.abs(a.y - y) -
          (Math.abs(b.x - x) + Math.abs(b.y - y))
      );
    if (closest) {
      this.put({ location: 'mainboard', coords: closest }, unit);
    }
  }

  get allPokemon() {
    return [...this.deployed, ...this.bonusSlots, ...this.sideboard].filter(
      isDefined
    );
  }

  get synergyMap() {
    const counts: Partial<Record<Category, number>> = {};
    const seen = new Set<PokemonName>();
    for (const unit of [...this.deployed, ...this.bonusSlots]) {
      if (!unit) {
        continue;
      }
      const { base, categories } = this.pool.pokemonData[unit.name];
      if (seen.has(base)) {
        continue;
      }
      seen.add(base);
      for (const category of categories) {
        counts[category] = (counts[category] ?? 0) + 1;
      }
    }
    return counts;
  }

  /** Stats that each Pokemon on the board gets from the ones in the bonus slots */
  get bonusStats() {
    const total = {
      maxHP: 0,
      attack: 0,
      defense: 0,
      specAttack: 0,
      specDefense: 0,
      speed: 0,
    };
    for (const unit of this.bonusSlots) {
      if (!unit) {
        continue;
      }
      const pokemon = this.pool.pokemonData[unit.name];
      const share = BONUS_STAT_SHARE[pokemon.stage];
      const stat = getBonusStat(pokemon);
      total.maxHP += Math.round(pokemon.maxHP * share);
      total[stat] += Math.round(pokemon[stat] * share);
    }
    return total;
  }

  get synergies() {
    return Object.entries(this.synergyMap)
      .map(([key, count]) => {
        const category = key as Category;
        return {
          category,
          count,
          tier: getSynergyTier(synergyData[category], count),
        };
      })
      .sort(
        (a, b) =>
          b.tier - a.tier ||
          b.count - a.count ||
          a.category.localeCompare(b.category)
      );
  }

  canAddPokemonToMainboard() {
    return this.deployed.length < this.teamSize;
  }

  canAddPokemonToSideboard() {
    return this.sideboard.includes(undefined);
  }

  at(location: PokemonLocation) {
    switch (location.location) {
      case 'mainboard':
        return this.mainboard[location.coords.x][location.coords.y];
      case 'sideboard':
        return this.sideboard[location.index];
      case 'bonusSlot':
        return this.bonusSlots[location.index];
    }
  }

  private put(location: PokemonLocation, unit?: OwnedPokemon) {
    switch (location.location) {
      case 'mainboard':
        this.mainboard[location.coords.x][location.coords.y] = unit;
        break;
      case 'sideboard':
        this.sideboard[location.index] = unit;
        break;
      case 'bonusSlot':
        this.bonusSlots[location.index] = unit;
        break;
    }
  }

  locate(id: number): PokemonLocation | undefined {
    for (const [x, column] of this.mainboard.entries()) {
      const y = column.findIndex((unit) => unit?.id === id);
      if (y !== -1) {
        return { location: 'mainboard', coords: { x, y } };
      }
    }
    const bonusIndex = this.bonusSlots.findIndex((unit) => unit?.id === id);
    if (bonusIndex !== -1) {
      return { location: 'bonusSlot', index: bonusIndex };
    }
    const index = this.sideboard.findIndex((unit) => unit?.id === id);
    return index === -1 ? undefined : { location: 'sideboard', index };
  }

  movePokemon(id: number, to: PokemonLocation) {
    const from = this.locate(id);
    if (!from) {
      return;
    }
    if (to.location === 'bonusSlot' && to.index >= this.bonusSlotCount) {
      return;
    }
    const unit = this.at(from)!;
    if (unit.spawnedBy && to.location !== 'mainboard') {
      return;
    }
    const target = this.at(to);
    if (
      from.location !== 'mainboard' &&
      to.location === 'mainboard' &&
      (!target || target.spawnedBy) &&
      !this.canAddPokemonToMainboard()
    ) {
      return;
    }
    this.put(to, unit);
    if (
      target?.spawnedBy &&
      from.location !== 'mainboard' &&
      to.location === 'mainboard'
    ) {
      // Spawned units can't swap off the board, so they move out of the way
      this.put(from, undefined);
      this.putNearest(to.coords, target);
      return;
    }
    this.put(from, target);
  }

  addItem(name: ItemName) {
    this.items.push(name);
  }

  /** Gives a Pokemon an item from the bag, and puts what it was holding back in the bag */
  equipItem(index: number, pokemonId: number) {
    const item = this.items[index];
    const location = this.locate(pokemonId);
    if (!item || !location) {
      return;
    }
    const unit = this.at(location)!;
    if (unit.spawnedBy) {
      return;
    }
    this.items.splice(index, 1, ...(unit.item ? [unit.item] : []));
    unit.item = item;
  }

  private unlockItemShop() {
    const tiers = this.mode.levels[this.level].itemShop;
    if (!tiers) {
      return;
    }
    const items: Array<{ name: ItemName; tier: ItemTier }> = [];
    for (const tier of tiers) {
      const choices = itemPools[tier].filter(
        (name) => !items.some((item) => item.name === name)
      );
      items.push({ name: getRandomInArray(choices), tier });
    }
    this.itemShops.push({ items, bought: 0 });
  }

  get itemShop(): ItemShop | undefined {
    return this.itemShops[0];
  }

  getItemCost(tier: ItemTier) {
    return itemCosts[tier][this.itemShop?.bought ?? 0];
  }

  buyItem(index: number) {
    const shop = this.itemShop;
    const item = shop?.items[index];
    if (!shop || !item) {
      return;
    }
    const cost = this.getItemCost(item.tier);
    if (this.gold < cost) {
      return;
    }
    this.gold -= cost;
    this.addItem(item.name);
    shop.items[index] = undefined;
    shop.bought++;
  }

  /** You can't leave without taking the free item */
  leaveItemShop() {
    if (this.itemShop?.bought) {
      this.itemShops.shift();
    }
  }

  refreshShop() {
    this.currentShop = this.pool.reroll(this, this.currentShop);
  }

  reroll() {
    if (this.gold < this.rerollCost) {
      return false;
    }
    this.gold -= this.rerollCost;
    this.refreshShop();
    return true;
  }

  /** Buy EXP at market rate */
  buyExp() {
    const expRates = this.expRates;
    if (
      !isDefined(expRates) ||
      !isDefined(this.expToLevel) ||
      this.gold < expRates.buyCost
    ) {
      return false;
    }

    this.gold -= expRates.buyCost;
    this.gainExp(expRates.buyGain);
    return true;
  }

  /** Add EXP and check for levels */
  gainExp(amount: number) {
    this.exp += amount;

    // Trigger any required level up
    while (isDefined(this.expToLevel) && this.exp >= this.expToLevel) {
      this.exp -= this.expToLevel;
      this.levelUp();
      // this.expToLevel is a getter so it will be updated next loop
    }
  }

  buyPokemon(index: number) {
    const name = this.currentShop[index];
    if (!name) {
      return;
    }
    const cost = this.pool.pokemonData[name].tier;
    if (this.gold < cost) {
      return;
    }
    const purchase = this.addPokemon(name);
    if (!purchase) {
      return;
    }
    this.gold -= cost;
    this.currentShop[index] = undefined;
    if (purchase.evolutions.length) {
      this.onEvolution?.(purchase);
    }
    return purchase;
  }

  addPokemon(name: PokemonName): Purchase | undefined {
    const index = this.sideboard.indexOf(undefined);
    const evolutions: Evolution[] = [];
    let unit: OwnedPokemon = { id: this.nextId, name };
    // A third copy can merge directly into the team even with a full bench.
    if (index !== -1) {
      this.sideboard[index] = unit;
    }
    const added = unit;
    while (true) {
      const evolution = this.pool.pokemonData[unit.name].evolution;
      if (!evolution) {
        break;
      }
      const matches = this.allPokemon.filter(
        (other) => other.name === unit.name
      );
      if (index === -1 && !evolutions.length) {
        matches.push(unit);
      }
      if (matches.length < 3) {
        break;
      }
      const consumed = matches.slice(0, 3);
      const location = this.locate(consumed[0].id)!;
      for (const other of consumed) {
        const slot = this.locate(other.id);
        if (slot) {
          this.put(slot, undefined);
        }
      }
      const [item, ...spareItems] = consumed
        .map((other) => other.item)
        .filter(isDefined);
      this.items.push(...spareItems);
      unit = { id: unit.id + 1, name: evolution, item };
      this.put(location, unit);
      evolutions.push({ consumed, result: unit, location });
    }
    if (index === -1 && !evolutions.length) {
      return;
    }
    this.nextId = unit.id + 1;
    return { added, index, evolutions };
  }

  getSellPrice(name: PokemonName) {
    const { tier, stage } = this.pool.pokemonData[name];
    return tier + 2 * (stage - 1);
  }

  sellPokemon(id: number) {
    const location = this.locate(id);
    if (!location) {
      return;
    }
    const unit = this.at(location)!;
    if (unit.spawnedBy) {
      return;
    }
    this.gold += this.getSellPrice(unit.name);
    this.pool.returnToShop(unit.name);
    if (unit.item) {
      this.addItem(unit.item);
    }
    this.put(location, undefined);
  }

  battleResult(won: boolean, stage: Stage) {
    if (won) {
      this.streak = Math.max(1, this.streak + 1);
    } else {
      this.streak = Math.min(-1, this.streak - 1);
      this.hp = Math.max(0, this.hp - stage.damage());
    }
    this.gold += stage.gold(this, won, Math.abs(this.streak));
  }
}
