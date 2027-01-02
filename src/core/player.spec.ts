import { describe, expect, jest, test } from '@jest/globals';
import { reaction } from 'mobx';
import { DEFAULT_EXP, getHyperRollGameMode } from './game-mode';
import { ShopPool } from './shop-pool';
import { getRandomAI, takeEnemyTurn } from './ai';
import { Player, PokemonLocation } from './player';
import { itemData } from './data/item.model';
import { pokemonData, PokemonName } from './data/pokemon.model';

function createPlayer() {
  const mode = getHyperRollGameMode();
  const pool = new ShopPool([[0, 0, 100, 0, 0, 0]], ['litwick'], pokemonData);
  return new Player('Test', mode, pool);
}

function createLevelablePlayer(levels: number[]) {
  const pool = new ShopPool([[0, 0, 100, 0, 0, 0]], ['litwick'], pokemonData);
  return new Player(
    'test',
    {
      name: 'test',
      stages: [{ rounds: 99, damage: () => 1, gold: () => 50 }],
      levels: levels.map((expToLevel) => ({
        teamSize: 1,
        expToLevel,
        shopOdds: [0, 1, 1, 1, 1, 1],
      })),
      shopPool: { 1: 100, 2: 100, 3: 100, 4: 100, 5: 100 },
      startingGold: 10,
      exp: DEFAULT_EXP,
    },
    pool
  );
}

function board(x: number): PokemonLocation {
  return { location: 'mainboard', coords: { x, y: 3 } };
}

describe('Player', () => {
  test('should consume a specific slot and publish one complete change when buying a Pokemon', () => {
    const player = createPlayer();
    player.refreshShop();
    const changes: number[][] = [];
    const dispose = reaction(
      () => [
        player.gold,
        player.currentShop.filter(Boolean).length,
        player.sideboard.filter(Boolean).length,
      ],
      (state) => changes.push(state)
    );
    player.buyPokemon(2);
    expect(player.buyPokemon(2)).toBeUndefined();
    dispose();
    expect(changes).toEqual([[8, 4, 1]]);
    expect(player.currentShop[2]).toBeUndefined();
    expect(player.currentShop[0]).toBe('litwick');
  });

  test('should return only unsold copies and charge once when rerolling', () => {
    const player = createPlayer();
    player.refreshShop();
    const left = player.pool.pools[2].length;
    player.buyPokemon(0);
    expect(player.reroll()).toBe(true);
    expect(player.gold).toBe(6);
    expect(player.pool.pools[2]).toHaveLength(left - 1);
    player.reroll();
    player.reroll();
    player.reroll();
    expect(player.reroll()).toBe(false);
    expect(player.buyPokemon(0)).toBeUndefined();
    expect(player.gold).toBe(0);
    expect(player.currentShop[0]).toBe('litwick');
  });

  test('should not be able to buy on a full bench unless evolving', () => {
    const player = createPlayer();
    player.refreshShop();
    for (const name of [
      'litwick',
      'abra',
      'abra',
      'gastly',
      'gastly',
      'gible',
      'gible',
      'weedle',
    ] as const) {
      player.addPokemon(name);
    }
    const gold = player.gold;
    expect(player.buyPokemon(1)).toBeUndefined();
    expect(player.gold).toBe(gold);
    expect(player.currentShop[1]).toBe('litwick');
    expect(player.canAddPokemonToSideboard()).toBe(false);
    player.sellPokemon(player.sideboard[7]!.id);
    player.buyPokemon(0);
    expect(player.canAddPokemonToSideboard()).toBe(false);
    expect(player.buyPokemon(1)?.evolutions[0].result.name).toBe('lampent');
    expect(player.canAddPokemonToSideboard()).toBe(true);
  });

  test('should resolve a chained evolution on the board before any animation', () => {
    const player = createPlayer();
    player.addPokemon('lampent');
    player.movePokemon(player.sideboard[0]!.id, board(2));
    player.addPokemon('lampent');
    player.addPokemon('litwick');
    player.addPokemon('litwick');
    const result = player.addPokemon('litwick')!;
    expect(result.evolutions.map((e) => e.result.name)).toEqual([
      'lampent',
      'chandelure',
    ]);
    const evolved = player.at(board(2))!;
    expect(evolved.name).toBe('chandelure');
    expect(player.sideboard.filter(Boolean)).toEqual([]);
    const left = player.pool.pools[2].length;
    player.sellPokemon(evolved.id);
    player.sellPokemon(evolved.id);
    expect(player.gold).toBe(16);
    expect(player.pool.pools[2]).toHaveLength(left + 9);
  });

  test('should count bonus slots for synergies but not for the team size', () => {
    const player = createPlayer();
    player.level = 9;
    player.addPokemon('litwick');
    const { id } = player.sideboard[0]!;
    player.movePokemon(id, { location: 'bonusSlot', index: 0 });
    expect(player.locate(id)).toEqual({ location: 'bonusSlot', index: 0 });
    expect(player.synergyMap.fire).toBe(1);
    expect(player.deployed).toEqual([]);

    // The team is full, so it can only swap onto the board
    for (let x = 0; x < player.teamSize; x++) {
      player.addPokemon('abra');
      const unit = player.sideboard.find(Boolean)!;
      player.mainboard[x][3] = { ...unit, name: 'landorus' };
      player.sideboard.fill(undefined);
    }
    player.movePokemon(id, { location: 'mainboard', coords: { x: 0, y: 5 } });
    expect(player.locate(id)?.location).toBe('bonusSlot');
    player.movePokemon(id, board(0));
    expect(player.at(board(0))?.name).toBe('litwick');
    expect(player.bonusSlots[0]?.name).toBe('landorus');
  });

  test.each([
    ['litwick', 0.1, 'specAttack'],
    ['lampent', 0.15, 'specAttack'],
    ['chandelure', 0.2, 'specAttack'],
    ['chesnaught', 0.2, 'defense'],
  ] as const)(
    'should share HP and the best stat of %s from a bonus slot',
    (name, share, stat) => {
      const player = createPlayer();
      player.level = 9;
      const none = player.bonusStats;
      expect(Object.values(none).every((value) => value === 0)).toBe(true);
      player.addPokemon(name);
      player.movePokemon(player.sideboard[0]!.id, {
        location: 'bonusSlot',
        index: 0,
      });
      expect(player.bonusStats).toEqual({
        ...none,
        maxHP: Math.round(pokemonData[name].maxHP * share),
        [stat]: Math.round(pokemonData[name][stat] * share),
      });
    }
  );

  test('should equip items, and swap them with the bag', () => {
    const player = createPlayer();
    player.addPokemon('litwick');
    const { id } = player.sideboard[0]!;
    player.addItem('liechi-berry');
    player.addItem('salac-berry');
    player.equipItem(1, id);
    expect(player.sideboard[0]?.item).toBe('salac-berry');
    expect(player.items).toEqual(['liechi-berry']);
    player.equipItem(0, id);
    expect(player.sideboard[0]?.item).toBe('liechi-berry');
    expect(player.items).toEqual(['salac-berry']);

    player.movePokemon(id, board(0));
    expect(player.at(board(0))?.item).toBe('liechi-berry');
    player.sellPokemon(id);
    expect(player.items).toEqual(['salac-berry', 'liechi-berry']);
  });

  test('should keep one item when evolving and return the rest to the bag', () => {
    const player = createPlayer();
    player.addPokemon('litwick');
    player.addPokemon('litwick');
    player.addItem('liechi-berry');
    player.addItem('salac-berry');
    player.equipItem(0, player.sideboard[0]!.id);
    player.equipItem(0, player.sideboard[1]!.id);
    player.addPokemon('litwick');
    expect(player.allPokemon).toHaveLength(1);
    expect(player.allPokemon[0]).toMatchObject({
      name: 'lampent',
      item: 'liechi-berry',
    });
    expect(player.items).toEqual(['salac-berry']);
  });

  test('should only allow Pokemon in open bonus slots', () => {
    const player = createPlayer();
    player.addPokemon('litwick');
    const { id } = player.sideboard[0]!;
    player.movePokemon(id, { location: 'bonusSlot', index: 0 });
    expect(player.locate(id)?.location).toBe('sideboard');
    player.level = 9;
    player.movePokemon(id, { location: 'bonusSlot', index: 1 });
    expect(player.locate(id)?.location).toBe('sideboard');
  });

  test('should evolve using a Pokemon in a bonus slot, and keep the slot', () => {
    const player = createPlayer();
    player.level = 9;
    player.addPokemon('litwick');
    player.movePokemon(player.sideboard[0]!.id, {
      location: 'bonusSlot',
      index: 0,
    });
    player.addPokemon('litwick');
    player.addPokemon('litwick');
    expect(player.bonusSlots[0]?.name).toBe('lampent');
    expect(player.allPokemon).toHaveLength(1);
  });

  test('should let the AI use its bonus slots without losing Pokemon', () => {
    const mode = getHyperRollGameMode();
    const pool = new ShopPool(
      mode.levels.map((level) => level.shopOdds),
      ['litwick'],
      pokemonData
    );
    const player = new Player('Test', mode, pool);
    player.level = 9;
    player.gold = 0;
    const team = [
      'landorus',
      'heatran',
      'skarmory',
      'fluttermane',
      'stonjourner',
      'gastly',
      'gastly',
      'abra',
    ] as const;
    team.forEach((name) => player.addPokemon(name));
    for (let turn = 0; turn < 2; turn++) {
      takeEnemyTurn(player, getRandomAI());
      expect(player.deployed).toHaveLength(player.teamSize);
      expect(player.bonusSlots.filter(Boolean)).toHaveLength(1);
      expect(player.sideboard.filter(Boolean)).toEqual([
        expect.objectContaining({ name: 'gastly' }),
      ]);
      expect(player.allPokemon.map((unit) => unit.name).sort()).toEqual(
        [...team].sort()
      );
    }
  });

  test('should deduplicate evolutionary lines for synergies and allow swaps at the team limit', () => {
    const player = createPlayer();
    player.addPokemon('lampent');
    player.addPokemon('litwick');
    player.addPokemon('abra');
    const [first, second, third] = player.sideboard;
    player.movePokemon(first!.id, board(0));
    player.movePokemon(second!.id, board(1));
    expect(player.synergyMap.fire).toBe(1);
    expect(player.synergyMap.sweeper).toBe(1);
    player.movePokemon(third!.id, board(2));
    expect(player.at(board(2))).toBeUndefined();
    player.movePokemon(third!.id, board(0));
    expect(player.sideboard[2]).toEqual(first);
    expect(player.synergyMap.sweeper).toBe(2);
    expect(player.synergies[0]).toEqual({
      category: 'sweeper',
      count: 2,
      tier: 1,
    });
  });

  test('should publish when the AI starts and ends its turn', () => {
    const player = createPlayer();
    const changes: boolean[] = [];
    const dispose = reaction(
      () => player.takingTurn,
      (takingTurn) => changes.push(takingTurn)
    );
    player.setTakingTurn(true);
    player.setTakingTurn(false);
    dispose();
    expect(changes).toEqual([true, false]);
  });

  test('should allow AI to shop and deploy without creating a scene', () => {
    const player = createPlayer();
    takeEnemyTurn(player, getRandomAI());
    expect(player.deployed.length).toBeGreaterThan(0);
    expect(player.deployed.length).toBeLessThanOrEqual(player.teamSize);
    expect(player.gold).toBeGreaterThanOrEqual(0);
  });

  test('should make the AI take free items and give them to Pokemon with a matching best stat', () => {
    const mode = getHyperRollGameMode();
    const pool = new ShopPool(
      mode.levels.map((level) => level.shopOdds),
      ['litwick'],
      pokemonData
    );
    const player = new Player('Test', mode, pool);
    player.gold = 0;
    player.levelUp();
    player.levelUp();
    player.levelUp();
    player.levelUp();
    player.addPokemon('abra');
    player.addPokemon('litwick');
    player.itemShops[0].items = [
      { name: 'liechi-berry', tier: 1 },
      { name: 'petaya-berry', tier: 1 },
      { name: 'salac-berry', tier: 1 },
    ];
    player.itemShops[1].items = [
      { name: 'liechi-berry', tier: 1 },
      { name: 'ganlon-berry', tier: 2 },
      { name: 'apicot-berry', tier: 2 },
    ];
    takeEnemyTurn(player, getRandomAI());
    expect(player.itemShops).toHaveLength(0);
    expect(player.gold).toBe(0);
    expect(player.items).toEqual([]);
    expect(player.deployed.map((unit) => unit.item).sort()).toEqual([
      'liechi-berry',
      'petaya-berry',
    ]);
  });

  describe('spawned units', () => {
    /** Puts a team along the front row */
    function createTeam(
      names: PokemonName[],
      data: typeof pokemonData = pokemonData
    ) {
      const pool = new ShopPool(
        Array(10).fill([0, 0, 100, 0, 0, 0]),
        ['litwick'],
        data
      );
      const player = new Player('Test', getHyperRollGameMode(), pool);
      player.level = 9;
      names.forEach((name, x) => {
        player.addPokemon(name);
        player.movePokemon(player.sideboard[0]!.id, board(x));
      });
      return player;
    }
    const getSpawned = (player: Player) =>
      player.mainboard.flat().filter((unit) => unit?.spawnedBy);
    const bugs: PokemonName[] = ['larvesta', 'grubbin', 'weedle'];

    test('should appear and disappear with the synergy', () => {
      const player = createTeam(bugs.slice(0, 2));
      expect(getSpawned(player)).toEqual([]);
      player.addPokemon('weedle');
      const { id } = player.sideboard[0]!;
      player.movePokemon(id, board(2));
      // Next to the weedle, on your own half
      expect(getSpawned(player)).toMatchObject([{ name: 'weedle' }]);
      expect(player.mainboard[2][4]?.spawnedBy).toBeDefined();

      player.sellPokemon(id);
      expect(getSpawned(player)).toEqual([]);
    });

    test('Electric should always have one conduit, next to an Electric', () => {
      const electrics: PokemonName[] = ['magnemite', 'pawmi', 'rotom_wash'];
      const player = createTeam(electrics);
      expect(getSpawned(player)).toMatchObject([{ name: 'conduit' }]);
      expect(player.mainboard[0][4]?.name).toBe('conduit');
      expect(player.synergyMap.electric).toBe(3);
    });

    test.each<[string, PokemonName[], PokemonName]>([
      ['the least evolved', ['volcarona', 'kakuna', 'grubbin'], 'grubbin'],
      ['then the cheapest', ['grubbin', 'larvesta', 'kakuna'], 'grubbin'],
      ['then the newest', ['volcarona', 'grubbin', 'weedle'], 'weedle'],
      ['then the newest', ['volcarona', 'weedle', 'grubbin'], 'grubbin'],
    ])('should copy %s Bug: %j', (_, team, expected) => {
      expect(getSpawned(createTeam(team))).toMatchObject([{ name: expected }]);
    });

    test('should change in place when a different Pokemon gets copied', () => {
      const player = createTeam(['charjabug', 'kakuna', 'larvesta']);
      const [copy] = getSpawned(player);
      expect(copy?.name).toBe('larvesta');
      const spot: PokemonLocation = {
        location: 'mainboard',
        coords: { x: 5, y: 5 },
      };
      player.movePokemon(copy!.id, spot);
      player.addPokemon('larvesta');
      player.addPokemon('larvesta');
      expect(player.at(board(2))?.name).toBe('volcarona');
      expect(getSpawned(player)).toHaveLength(1);
      expect(player.at(spot)?.name).toBe('kakuna');
      expect(player.at(spot)?.spawnedBy).toBeDefined();
    });

    test('should not count as one of your Pokemon', () => {
      const player = createTeam(bugs);
      expect(player.deployed).toHaveLength(3);
      expect(player.synergyMap.bug).toBe(3);
      // Two of your own and the copy don't make a third
      player.addPokemon('weedle');
      expect(player.allPokemon.map(({ name }) => name)).not.toContain('kakuna');

      const { id } = getSpawned(player)[0]!;
      const { gold } = player;
      player.addItem('salac-berry');
      player.equipItem(0, id);
      player.sellPokemon(id);
      player.movePokemon(id, { location: 'sideboard', index: 5 });
      player.movePokemon(id, { location: 'bonusSlot', index: 0 });
      expect(player.items).toEqual(['salac-berry']);
      expect(player.gold).toBe(gold);
      expect(player.locate(id)?.location).toBe('mainboard');
    });

    test('should swap on the board, and make room for Pokemon from the bench', () => {
      const player = createTeam(bugs);
      const { id } = getSpawned(player)[0]!;
      const from = player.locate(id)!;
      player.movePokemon(id, board(0));
      expect(player.at(from)?.name).toBe('larvesta');

      player.addPokemon('litwick');
      player.movePokemon(player.sideboard[0]!.id, board(0));
      expect(player.at(board(0))?.name).toBe('litwick');
      expect(player.sideboard[0]).toBeUndefined();
      expect(getSpawned(player)).toMatchObject([{ id }]);

      // Not if the team is full
      for (const name of ['abra', 'seedot', 'heatran'] as const) {
        player.addPokemon(name);
      }
      player.movePokemon(player.sideboard[0]!.id, board(4));
      player.movePokemon(player.sideboard[1]!.id, board(5));
      expect(player.canAddPokemonToMainboard()).toBe(false);
      const spot = player.locate(id)!;
      player.movePokemon(player.sideboard[2]!.id, spot);
      expect(player.at(spot)?.id).toBe(id);
      expect(player.sideboard[2]?.name).toBe('heatran');
    });

    test('should come from moves too, while that Pokemon is on the board', () => {
      const player = createTeam(['abra'], {
        ...pokemonData,
        abra: {
          ...pokemonData.abra,
          move: {
            type: 'passive',
            displayName: '',
            description: '',
            getSpawns: ({ self }) => [{ name: self.name }],
          },
        },
      });
      expect(getSpawned(player)).toMatchObject([{ name: 'abra' }]);
      expect(player.mainboard[0][4]?.spawnedBy).toBeDefined();
      player.movePokemon(player.deployed[0].id, {
        location: 'sideboard',
        index: 0,
      });
      expect(getSpawned(player)).toEqual([]);
    });

    test('should come from held items too, alongside the ones from moves', () => {
      const getSpawns = () => [{ name: 'litwick' as const }];
      const replaced = jest.replaceProperty(itemData, 'salac-berry', {
        ...itemData['salac-berry'],
        effect: { getSpawns },
      });
      const player = createTeam(['abra', 'heatran'], {
        ...pokemonData,
        abra: {
          ...pokemonData.abra,
          move: {
            type: 'passive',
            displayName: '',
            description: '',
            getSpawns,
          },
        },
      });
      expect(getSpawned(player)).toHaveLength(1);

      player.addItem('salac-berry');
      player.addItem('liechi-berry');
      const [{ id }] = player.deployed;
      player.equipItem(0, id);
      expect(getSpawned(player)).toHaveLength(2);

      // Swapping it out puts it back in the bag
      player.equipItem(0, id);
      expect(player.items).toEqual(['salac-berry']);
      expect(getSpawned(player)).toHaveLength(1);
      replaced.restore();
    });

    test('should come back when the AI rearranges its team', () => {
      const player = createTeam(bugs);
      for (let i = 0; i < 3; i++) {
        takeEnemyTurn(player, {
          name: 'test',
          decideBuys: () => [],
          prioritiseBoard: ({ allPokemon }) => allPokemon,
          decideReroll: () => false,
        });
        expect(player.deployed).toHaveLength(3);
        expect(getSpawned(player)).toHaveLength(1);
      }
    });
  });

  describe('EXP', () => {
    test('should set EXP defaults', () => {
      const player = createLevelablePlayer([8, 20]);
      expect(player.expRates).toEqual(DEFAULT_EXP);
    });

    test('should gain EXP and level up', () => {
      const player = createLevelablePlayer([8, 20]);
      expect(player.level).toBe(0);
      player.gainExp(4);
      expect(player.level).toBe(0);
      player.gainExp(4);
      expect(player.level).toBe(1);
    });

    test('should carry over EXP', () => {
      const player = createLevelablePlayer([6, 20]);
      player.gainExp(8);
      expect(player.level).toBe(1);
      expect(player.exp).toBe(2);
    });

    test('should handle multiple levels at once', () => {
      const player = createLevelablePlayer([2, 2, 20]);

      player.gainExp(4);
      expect(player.level).toBe(2);
    });

    test('should buy EXP and level up with gold when calling buyEXP', () => {
      const player = createLevelablePlayer([8, 20]);
      player.gold = 8;

      expect(player.buyExp()).toBe(true);
      expect(player.gold).toBe(4);
      expect(player.exp).toBe(4);

      expect(player.buyExp()).toBe(true);
      expect(player.level).toBe(1);

      // Should be out of gold
      expect(player.buyExp()).toBe(false);
    });
  });

  describe('PokeMart', () => {
    test('should open once for each level that has one', () => {
      const player = createPlayer();
      player.levelUp();
      player.levelUp();
      player.levelUp();
      expect(player.itemShops).toHaveLength(1);
      player.levelUp();
      player.levelUp();
      player.levelUp();
      expect(
        player.itemShops.map((shop) => shop.items.map((item) => item?.tier))
      ).toEqual([
        [1, 1, 1],
        [2, 2, 2],
        [1, 1, 1],
      ]);
      for (const { items } of player.itemShops) {
        expect(new Set(items.map((item) => item?.name)).size).toBe(3);
      }
    });

    test('should give one item for free and charge more for each one after', () => {
      const player = createPlayer();
      player.levelUp();
      player.levelUp();
      player.levelUp();
      player.levelUp();
      player.leaveItemShop();
      expect(player.itemShops).toHaveLength(2);

      const names = player.itemShop!.items.map((item) => item!.name);
      player.gold = 8;
      player.buyItem(0);
      expect(player.gold).toBe(8);
      player.buyItem(0);
      player.buyItem(1);
      expect(player.gold).toBe(5);
      player.buyItem(2);
      expect(player.gold).toBe(5);
      expect(player.items).toEqual(names.slice(0, 2));

      player.leaveItemShop();
      expect(player.itemShops).toHaveLength(1);
      player.gold = 4;
      player.buyItem(0);
      expect(player.gold).toBe(4);
      player.buyItem(1);
      expect(player.gold).toBe(0);
    });
  });
});
