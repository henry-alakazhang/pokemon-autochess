import { Category, getSynergyTier, synergyData } from './data/game.model';
import { itemData, type ItemName } from './data/item.model';
import { getBonusStat, getPokemonStrength } from './data/pokemon.helpers';
import { Pokemon, pokemonData, PokemonName } from './data/pokemon.model';
import { flatten, getRandomInArray, isDefined } from '../helpers';
import { BOARD_WIDTH } from './board-size';
import { Player, OwnedPokemon } from './player';
import { runInAction } from 'mobx';

export interface AIStrategy {
  readonly name: string;
  /** Given a player (with access to the current shop), return the Pokemon to buy */
  readonly decideBuys: (player: Player) => PokemonName[];
  /** Given a player (with access to their main/sideboard), order the Pokemon by priority to place on board */
  readonly prioritiseBoard: (player: Player) => OwnedPokemon[];
  /** Given a player (with access to their gold/board), decide whether to reroll the sholl or not */
  readonly decideReroll: (player: Player) => boolean;
  /** Given a player (with access to their main/sideboard), decide whether to sell any Pokemon */
  readonly decideSells?: (player: Player) => OwnedPokemon[];
}

/**
 * Board prioritisation logic
 * Sorts Pokemon by a provided comparator, then filters for duplicates
 */
function genericPrioritiseBoard(
  player: Player,
  sortFn = (a: OwnedPokemon, b: OwnedPokemon) =>
    getPokemonStrength(pokemonData[b.name]) -
    getPokemonStrength(pokemonData[a.name])
): OwnedPokemon[] {
  // Shortcut: For board size <= 2 just play strongest units.
  // ignore any specialised ordering logic as well.
  if (player.teamSize <= 2) {
    return player.allPokemon.sort(
      (a: OwnedPokemon, b: OwnedPokemon) =>
        getPokemonStrength(pokemonData[b.name]) -
        getPokemonStrength(pokemonData[a.name])
    );
  }

  const allPokemon = player.allPokemon.sort(sortFn);
  // The last picks go in the bonus slots
  const maxPicks = player.teamSize + player.bonusSlotCount;

  // ==========================================================
  // STEP 1:
  // partition all the pokemon into originals and dupes
  // and calculate the max possible values of each synergy
  // ==========================================================
  const allSynergies: { [k in Category]?: number } = {};
  const seenPokemon: { [k in PokemonName]?: boolean } = {};
  let deduplicatedPokemon: OwnedPokemon[] = [];
  const duplicates: OwnedPokemon[] = [];
  allPokemon.forEach((pokemon) => {
    if (seenPokemon[pokemonData[pokemon.name].base]) {
      duplicates.push(pokemon);
      return;
    }

    pokemonData[pokemon.name].categories.forEach((category) => {
      // add 1 to the synergy, capping out at current max team size (plus bonus slots)
      // eg. if 3 units on board and have 4 of a synergy on bench,
      // the max possible count for that synergy is still 3
      allSynergies[category] = Math.min(
        (allSynergies[category] ?? 0) + 1,
        maxPicks
      );
    });
    deduplicatedPokemon.push(pokemon);
    seenPokemon[pokemonData[pokemon.name].base] = true;
  });

  // ==========================================================
  // STEP 2:
  // track a board and synergies we're building as we go
  // ==========================================================
  const currentBoard: OwnedPokemon[] = [];
  const currentSynergyCounts: { [k in Category]?: number } = {};
  /** Function that adds a Pokemon to the current board we're building */
  const addToCurrentBoard = (pokemon: OwnedPokemon) => {
    //  add to board
    currentBoard.push(pokemon);
    // remove from current working list
    deduplicatedPokemon = deduplicatedPokemon.filter((p) => p !== pokemon);
    // and count synergies
    pokemonData[pokemon.name].categories.forEach((category) => {
      currentSynergyCounts[category] =
        (currentSynergyCounts[category] ?? 0) + 1;
    });
  };

  // ==========================================================
  // STEP 3:
  // Always add the "strongest" Pokemon, which should be
  // the first Pokemon in the list (sorted by strength)
  // ==========================================================
  if (!deduplicatedPokemon.length) {
    return [];
  }
  addToCurrentBoard(deduplicatedPokemon[0]);

  // ==========================================================
  // STEP 4:
  // Find the "key" synergy, ie the one with the highest count
  // Slightly prioritise whatever the strongest Pokemon is
  // ==========================================================
  const [biggestSynergy, biggestSynergyCount] = Object.entries(allSynergies)
    .sort(
      ([aCategory, aCount], [bCategory, bCount]) =>
        aCount +
        (currentSynergyCounts[aCategory as Category] ?? 0) -
        bCount +
        (currentSynergyCounts[bCategory as Category] ?? 0)
    )
    .pop() as [Category, number];

  const biggestSynergyHighestTier = getSynergyTier(
    synergyData[biggestSynergy],
    biggestSynergyCount
  );

  // ==========================================================
  // STEP 5:
  // Select the rest of the board one at a time, prioritising:
  //  1. The "key" synergy, up to the highest tier possible
  //  2. Any units that boost the tier of a splash trait
  //  3. The strongest unit out of the rest
  // ==========================================================
  while (currentBoard.length < maxPicks) {
    if (deduplicatedPokemon.length === 0) {
      console.warn('Not enough deduplicated Pokemon to build a full board!');
      break;
    }

    // if we're not at the highest possible tier,
    // then try to add the key synergy until we are.
    if (
      getSynergyTier(
        synergyData[biggestSynergy],
        currentSynergyCounts[biggestSynergy] ?? 0
      ) < biggestSynergyHighestTier
    ) {
      const mainSynergyMon = deduplicatedPokemon.find((pokemon) =>
        pokemonData[pokemon.name].categories.includes(biggestSynergy)
      );
      if (mainSynergyMon) {
        addToCurrentBoard(mainSynergyMon);
        continue;
      }
    }

    // otherwise, try to add some splash traits in
    const nextStrongestMon = deduplicatedPokemon[0];
    const improvesAnyTraitMon = deduplicatedPokemon.find((pokemon) =>
      pokemonData[pokemon.name].categories.some(
        (category) =>
          getSynergyTier(
            synergyData[category],
            (currentSynergyCounts[category] ?? 0) + 1
          ) >
          getSynergyTier(
            synergyData[category],
            currentSynergyCounts[category] ?? 0
          )
      )
    );
    if (
      improvesAnyTraitMon &&
      getPokemonStrength(pokemonData[nextStrongestMon.name]) -
        getPokemonStrength(pokemonData[improvesAnyTraitMon.name]) <=
        2
    ) {
      // if the trait bot is not significantly weaker than the next strongest Pokemon, add it
      addToCurrentBoard(improvesAnyTraitMon);
    } else {
      // otherwise, add the strongest Pokemon
      addToCurrentBoard(nextStrongestMon);
    }
  }

  // priority is the selected board, duplicates (so we can keep rolling), then remaining dedupes
  // This is relevant because the AI sell fallback logic will delete from the end
  // so let's not sacrifice all the stuff we spent ages rolling for...
  const boardOrder = [...currentBoard, ...duplicates, ...deduplicatedPokemon];
  if (boardOrder.length !== allPokemon.length) {
    console.error(allPokemon);
    console.error(currentBoard, duplicates, deduplicatedPokemon);
    throw new Error(`Board prioritisation didnt return units exactly`);
  }
  return boardOrder;
}

/**
 * Buy/sell prioritisation logic.
 *
 * Of an array of Pokemon, returns an equivalent array of whether the player wants them or not.
 */
function decideWant(
  player: Player,
  list: readonly Pokemon[],
  {
    forced,
    strict = false,
  }: {
    forced?: readonly Category[];
    /**
     * Increases how much quality we expect out of the board
     * Usually only use this for selling, since we can buy some extra crap and sell later.
     */
    strict?: boolean;
  } = {}
) {
  // count number of copies of each pokemon
  const totalCopies: { [k in PokemonName]?: number } = {};
  player.allPokemon.forEach((pokemon) => {
    const count = 3 ** (pokemonData[pokemon.name].stage - 1);
    totalCopies[pokemonData[pokemon.name].base] =
      (totalCopies[pokemonData[pokemon.name].base] ?? 0) + count;
  });

  // find board Pokemon with a lot of copies: that's the reroll target
  const allBoardUnits = flatten(player.mainboard)
    .filter(isDefined)
    .map((pokemon) => pokemonData[pokemon.name].base);
  const rerollTarget = allBoardUnits.find(
    (pokemonName) =>
      (totalCopies[pokemonName] ?? 0) >= 3 &&
      (totalCopies[pokemonName] ?? 0) < 9 &&
      pokemonData[pokemonName].tier <= 3
  );

  /** Whether adding a Pokemon to the mainboard will improve synergies */
  const willImproveSynergies = (pokemon: Pokemon) =>
    !allBoardUnits.some((boardUnit) => pokemon.base === boardUnit) &&
    pokemon.categories.some(
      (category) =>
        getSynergyTier(
          synergyData[category],
          (player.synergyMap[category] ?? 0) + 1
        ) >
        getSynergyTier(synergyData[category], player.synergyMap[category] ?? 0)
    );

  // list all the bench units that will improve synergies
  // note: this should be sorted by approxiamte strength because he sideboard should be
  const potentialNextUnits = player.sideboard
    .filter(isDefined)
    .filter((pokemon) => willImproveSynergies(pokemonData[pokemon.name]));
  // and also find if there are any already-evolved ready-to-go ones.
  const strongNextUnit = potentialNextUnits.find(
    (pokemon) => pokemonData[pokemon.name].stage >= 2
  );

  // then we decide if we want the Pokemon
  const defaultWants = list.map((pokemon) => {
    // YES if board has empty slots and no sideboard to fill them with
    if (
      player.canAddPokemonToMainboard() &&
      player.sideboard.every((slot) => !isDefined(slot))
    ) {
      return true;
    }

    // NO if already have a 3* version
    if ((totalCopies[pokemon.base] ?? 0) >= 9) {
      return false;
    }

    // NO to excess copies if not rerolling for that Pokemon
    if ((totalCopies[pokemon.base] ?? 0) > 3 && pokemon.base !== rerollTarget) {
      return false;
    }

    // NO if max level and 2* Pokemon is not already on board
    // since we're unlikely to put them on the board or level them up further.
    if (
      strict &&
      player.teamSize === 6 &&
      (totalCopies[pokemon.base] ?? 0) >= 3 &&
      !allBoardUnits.includes(pokemon.name)
    ) {
      return false;
    }

    // strict:
    // NO to random weaker units at higher levels
    // level 3 start ignoring 1* 1-costs, ramping up to selling excess 2/3 costs
    if (
      strict &&
      getPokemonStrength(pokemon) <= player.teamSize + 1 &&
      rerollTarget !== pokemon.base
    ) {
      return false;
    }

    // YES if it matches our forced synergies
    if (pokemon.categories.some((category) => forced?.includes(category))) {
      return true;
    }

    // YES if this Pokemon would give an extra tier of a synergy,
    // and player is not max level (ie. can potentially fit on board later)
    if (
      // only flex for forced comps with no explicit splash
      (!forced || forced.length === 1) &&
      // only hold extra units when can still level up
      player.teamSize < 6 &&
      // don't pick up if we already have a candidate for next board unit
      !strongNextUnit &&
      pokemon.categories.some(
        (category) =>
          getSynergyTier(
            synergyData[category],
            (player.synergyMap[category] ?? 0) + 1
          ) >
          getSynergyTier(
            synergyData[category],
            player.synergyMap[category] ?? 0
          )
      )
    ) {
      return true;
    }

    // end of forced logic: remaining is for flex only
    if (forced) {
      return false;
    }

    // YES if can improve our active on-board synergies
    // and we don't have enough units on bench or some of them are weak
    if (
      (potentialNextUnits.length < 6 - player.teamSize ||
        potentialNextUnits.some(
          (potentialUnit) => pokemonData[potentialUnit.name].tier < pokemon.tier
        )) &&
      pokemon.categories.some(
        (category) =>
          getSynergyTier(
            synergyData[category],
            (player.synergyMap[category] ?? 0) + 1
          ) >
          getSynergyTier(
            synergyData[category],
            player.synergyMap[category] ?? 0
          )
      )
    ) {
      return true;
    }

    // YES if we've already picked one up - might as well try to 2*
    // when strict, only keep / buy for pairs
    if (
      totalCopies[pokemon.base] === 2 ||
      (!strict && totalCopies[pokemon.base] === 1)
    ) {
      return true;
    }

    // NO otherwise
    return false;
  });

  // if we want to sell stuff and can't decide, just sell all the random 1-ofs
  if (strict && !defaultWants.includes(false)) {
    console.warn("AI couldn't decide sells, selling everything not paired");
    return list.map((pokemon) => totalCopies[pokemon.base] !== 1);
  }

  // otherwise we should be good
  return defaultWants;
}

function genericDecideSells(player: Player) {
  // don't sell if still room to buy.
  if (player.canAddPokemonToSideboard()) {
    return [];
  }

  const wanted = decideWant(
    player,
    player.sideboard
      .filter(isDefined)
      .map((pokemon) => pokemonData[pokemon.name]),
    { strict: true }
  );
  return (
    player.sideboard
      .filter(isDefined)
      .filter((_, index) => !wanted[index])
      // don't sell tooo much
      .slice(-4)
  );
}

/** Simple flexible AI which donkey rolls, prioritising units with categories that match its active board */
const basicFlexAI: AIStrategy = {
  name: 'Basic Flex',
  decideBuys: (player: Player) => {
    const offers = player.currentShop.filter(isDefined);
    const wants = decideWant(
      player,
      offers.map((pokemon) => pokemonData[pokemon])
    );
    return offers.filter((_, index) => wants[index] === true);
  },
  prioritiseBoard: genericPrioritiseBoard,
  // always reroll if enough gold to buy some units
  decideReroll: (player: Player) =>
    player.gold > 6 && player.canAddPokemonToSideboard(),
  decideSells: genericDecideSells,
};

function generateHardForceAI(
  primary?: Category,
  splash: readonly Category[] = []
): AIStrategy {
  return {
    name: `Hard Force ${primary} + ${splash.join(' + ')}`,
    /** Buy Pokemon of the categories being forced */
    decideBuys: (player: Player) => {
      const offers = player.currentShop.filter(isDefined);
      const wants = decideWant(
        player,
        offers.map((pokemon) => pokemonData[pokemon]),
        { forced: primary ? [primary, ...splash] : splash }
      );
      return offers.filter((_, index) => wants[index] === true);
    },
    /**
     * Prioritise Pokemon that will match the forced types
     * and pick the ones that are stronger
     */
    prioritiseBoard: (player: Player) => {
      return genericPrioritiseBoard(player, (a, b) => {
        // always prioritise primary force units (if there is a primary trait)
        const primaryCategoryDiff =
          pokemonData[b.name].categories.filter((c) => c === primary).length -
          pokemonData[a.name].categories.filter((c) => c === primary).length;

        // include secondary categories based on how many there are
        const splashCategoryDiff =
          pokemonData[b.name].categories.filter((category) =>
            splash.includes(category)
          ).length -
          pokemonData[a.name].categories.filter((category) =>
            splash.includes(category)
          ).length;
        const pokemonStrengthDiff =
          getPokemonStrength(pokemonData[b.name]) -
          getPokemonStrength(pokemonData[a.name]);
        // pick Pokemon that fit the categories, then order by power
        return primaryCategoryDiff || splashCategoryDiff || pokemonStrengthDiff;
      });
    },
    /** Donkey as long as there's money and room to buy units */
    decideReroll: (player: Player) =>
      player.gold > 6 && player.canAddPokemonToSideboard(),
    decideSells: genericDecideSells,
  };
}

const hardForceStrategies: AIStrategy[] = [
  // single vertical trait comps
  // comps capable of filling 6 vertical
  generateHardForceAI('dark'),
  generateHardForceAI('fire'),
  generateHardForceAI('bulky attacker'),
  generateHardForceAI('sweeper'),

  // comps that will focus a trait with some flex units
  generateHardForceAI('dragon'),
  generateHardForceAI('bug'),
  generateHardForceAI('poison'),
  generateHardForceAI('ground'),
  generateHardForceAI('pivot'),
  generateHardForceAI('water'),
  generateHardForceAI('electric'),
  generateHardForceAI('revenge killer'),

  // non-full verticals + explicit supports
  generateHardForceAI('poison', ['disruptor']),
  generateHardForceAI('revenge killer', ['electric']),
  generateHardForceAI('ground', ['bulky attacker']),
  generateHardForceAI('pivot', ['ground']),
  generateHardForceAI('pivot', ['dark']),
  generateHardForceAI('wallbreaker', ['grass', 'steel']),

  // generic frontline + backline
  generateHardForceAI(undefined, ['psychic', 'wall']),
  generateHardForceAI(undefined, ['psychic', 'bulky attacker']),
  generateHardForceAI(undefined, ['sweeper', 'steel']),
  generateHardForceAI(undefined, ['sweeper', 'ghost']),
  generateHardForceAI(undefined, ['wallbreaker', 'wall']),
];

export function getRandomAI(): AIStrategy {
  // add a few flex players every game
  if (Math.random() < 0.33) {
    return basicFlexAI;
  }

  // plus some hard forcers
  return getRandomInArray(hardForceStrategies);
}

function isGoodItem(item: ItemName, unit: OwnedPokemon) {
  return itemData[item].bestStat === getBonusStat(pokemonData[unit.name]);
}

function equipItems(player: Player, team: readonly OwnedPokemon[]) {
  for (const item of [...player.items]) {
    const needsItem = team.filter((unit) => !unit.item);
    const unit =
      needsItem.find((other) => isGoodItem(item, other)) ?? needsItem[0];
    if (!unit) {
      return;
    }
    player.equipItem(player.items.indexOf(item), unit.id);
  }
}

/**
 * Takes the free item from each PokeMart, and gives items to Pokemon on the board.
 * `team` should be in order of priority.
 */
function takeItems(player: Player, team: readonly OwnedPokemon[]) {
  while (player.itemShop) {
    const offers = player.itemShop.items;
    const needsItem = team.filter((unit) => !unit.item);
    const choice = needsItem
      .map((unit) =>
        offers.findIndex((offer) => offer && isGoodItem(offer.name, unit))
      )
      .find((index) => index !== -1);
    player.buyItem(choice ?? 0);
    player.leaveItemShop();
    equipItems(player, team);
  }
  // There can be items in the bag from selling or evolving Pokemon
  equipItems(player, team);
}

export function takeEnemyTurn(player: Player, strategy: AIStrategy) {
  runInAction(() => {
    player.refreshShop();
    let order: OwnedPokemon[];
    do {
      for (const name of strategy.decideBuys(player)) {
        player.buyPokemon(player.currentShop.indexOf(name));
      }

      order = strategy.prioritiseBoard(player);
      for (const column of player.mainboard) {
        column.fill(undefined);
      }
      player.bonusSlots.fill(undefined);
      player.sideboard.fill(undefined);
      const nextColumn = Array(BOARD_WIDTH).fill(0);
      order.forEach((unit, index) => {
        const { teamSize, bonusSlotCount } = player;
        if (index >= teamSize + bonusSlotCount) {
          player.sideboard[index - teamSize - bonusSlotCount] = unit;
          return;
        }
        if (index >= teamSize) {
          player.bonusSlots[index - teamSize] = unit;
          return;
        }
        const row =
          pokemonData[unit.name].basicAttack.range === 1
            ? Math.ceil(BOARD_WIDTH / 2)
            : BOARD_WIDTH - 1;
        player.mainboard[nextColumn[row]][row] = unit;
        nextColumn[row]++;
      });

      strategy
        .decideSells?.(player)
        .forEach((unit) => player.sellPokemon(unit.id));
      if (!player.canAddPokemonToSideboard()) {
        player.sideboard.slice(-3).forEach((unit) => {
          if (unit) {
            player.sellPokemon(unit.id);
          }
        });
      }
    } while (strategy.decideReroll(player) && player.reroll());

    takeItems(player, order.slice(0, player.teamSize));
  });
}
