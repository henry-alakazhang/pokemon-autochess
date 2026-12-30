import { describe, expect, test } from '@jest/globals';
import { reaction } from 'mobx';
import { DEFAULT_EXP, getHyperRollGameMode } from './game-mode';
import { ShopPool } from './shop-pool';
import { getRandomAI, takeEnemyTurn } from './ai';
import { Player, PokemonLocation } from './player';
import { pokemonData } from './data/pokemon.model';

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
});
