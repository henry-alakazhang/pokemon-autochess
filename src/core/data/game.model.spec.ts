import {
  afterAll,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { mapPokemonCoords } from '../../scenes/game/combat/combat.helpers';
import { CombatScene } from '../../scenes/game/combat/combat.scene';
import { getDebugGameMode } from '../game-mode';
import { GameState } from '../game-state';
import { GameScene } from '../../scenes/game/game.scene';
import {
  createPlayer,
  createTestingGame,
  getPokemonInScene,
  startTestingCombatScene,
  tick,
} from '../../testing/helpers';
import {
  getNextThreshold,
  getSynergyTier,
  Synergy,
  synergyData,
} from './game.model';
import type { PlayerObject } from '../../objects/player.object';
import { pokemonData } from './pokemon.model';

// Create a mock synergy with given threshold/exactness
const createSynergy = (
  thresholds: number[],
  isExactThreshold?: boolean
): Synergy => ({
  category: 'normal' as const,
  displayName: 'Test Synergy',
  description: 'Test',
  thresholds,
  isExactThreshold,
});

describe('getSynergyTier', () => {
  describe('with standard thresholds', () => {
    test('should return tier 0 when count is below all thresholds', () => {
      expect(getSynergyTier(createSynergy([2, 4, 6]), 0)).toBe(0);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 1)).toBe(0);
    });

    test('should return tier when count reaches a threshold', () => {
      expect(getSynergyTier(createSynergy([2, 4, 6]), 2)).toBe(1);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 3)).toBe(1);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 4)).toBe(2);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 5)).toBe(2);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 6)).toBe(3);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 7)).toBe(3);
      expect(getSynergyTier(createSynergy([2, 4, 6]), 100)).toBe(3);
    });

    test('should handle single threshold', () => {
      expect(getSynergyTier(createSynergy([3]), 2)).toBe(0);
      expect(getSynergyTier(createSynergy([3]), 3)).toBe(1);
      expect(getSynergyTier(createSynergy([3]), 4)).toBe(1);
    });

    test('should handle empty thresholds array', () => {
      expect(getSynergyTier(createSynergy([]), 0)).toBe(0);
      expect(getSynergyTier(createSynergy([]), 5)).toBe(0);
    });
  });

  describe('with exact thresholds', () => {
    test('should return tier 0 when count does not match any threshold', () => {
      expect(getSynergyTier(createSynergy([1, 4], true), 0)).toBe(0);
      expect(getSynergyTier(createSynergy([1, 4], true), 2)).toBe(0);
      expect(getSynergyTier(createSynergy([1, 4], true), 3)).toBe(0);
      expect(getSynergyTier(createSynergy([1, 4], true), 5)).toBe(0);
    });

    test('should return tier when count exactly matches a threshold', () => {
      expect(getSynergyTier(createSynergy([1, 4], true), 1)).toBe(1);
      expect(getSynergyTier(createSynergy([1, 4], true), 4)).toBe(2);
    });

    test('should handle multiple exact thresholds', () => {
      expect(getSynergyTier(createSynergy([1, 3, 5], true), 1)).toBe(1);
      expect(getSynergyTier(createSynergy([1, 3, 5], true), 3)).toBe(2);
      expect(getSynergyTier(createSynergy([1, 3, 5], true), 5)).toBe(3);
      expect(getSynergyTier(createSynergy([1, 3, 5], true), 2)).toBe(0);
      expect(getSynergyTier(createSynergy([1, 3, 5], true), 4)).toBe(0);
    });

    test('should handle single exact threshold', () => {
      expect(getSynergyTier(createSynergy([3], true), 2)).toBe(0);
      expect(getSynergyTier(createSynergy([3], true), 3)).toBe(1);
      expect(getSynergyTier(createSynergy([3], true), 4)).toBe(0);
    });

    test('should handle empty thresholds array with exact matching', () => {
      expect(getSynergyTier(createSynergy([], true), 0)).toBe(0);
      expect(getSynergyTier(createSynergy([], true), 5)).toBe(0);
    });
  });
});

describe('getNextThreshold', () => {
  describe('with standard thresholds', () => {
    test('should always return the next threshold for standard thresholds', () => {
      expect(getNextThreshold(createSynergy([2, 4, 6]), 0)).toBe(2);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 1)).toBe(2);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 2)).toBe(4);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 3)).toBe(4);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 4)).toBe(6);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 5)).toBe(6);
      expect(getNextThreshold(createSynergy([2, 4, 6]), 6)).toBe(6);
    });
  });

  describe('with exact thresholds', () => {
    test('should return the first exact threshold if below or at it', () => {
      expect(getNextThreshold(createSynergy([2, 4], true), 0)).toBe(2);
      expect(getNextThreshold(createSynergy([2, 4], true), 1)).toBe(2);
      expect(getNextThreshold(createSynergy([2, 4], true), 2)).toBe(2);
    });

    test('should return the previous threshold if between thresholds', () => {
      expect(getNextThreshold(createSynergy([1, 4], true), 2)).toBe(1);
      expect(getNextThreshold(createSynergy([1, 4], true), 3)).toBe(1);
      expect(getNextThreshold(createSynergy([1, 4], true), 4)).toBe(4);
      expect(getNextThreshold(createSynergy([1, 4], true), 5)).toBe(4);
      expect(getNextThreshold(createSynergy([1, 4], true), 6)).toBe(4);
    });
  });
});

describe('individual synergy effects', () => {
  let game: Phaser.Game;
  let gameScene: GameScene;
  let scene: CombatScene;

  beforeAll(async () => {
    game = await createTestingGame();
    game.scene.start(GameScene.KEY, new GameState(getDebugGameMode()));
    gameScene = game.scene.getScene(GameScene.KEY) as GameScene;
  });

  afterAll(() => {
    game.destroy(true);
  });

  describe('normal', () => {
    test.each([
      { count: 3, won: true, gold: 0 },
      { count: 3, won: false, gold: 1 },
      { count: 6, won: true, gold: 1 },
      { count: 6, won: false, gold: 1 },
    ])(
      'with $count normal types and won: $won, should give $gold gold',
      ({ count, won, gold }) => {
        const { mainboard } = createPlayer({
          scene: gameScene,
          board: [{ name: 'blissey', location: { x: 0, y: 3 } }],
        });
        let gained = 0;
        // only the Pick Up roll; Phaser needs real random values for its IDs
        const random = jest.spyOn(Math, 'random').mockReturnValueOnce(0.1);
        synergyData.normal.onRoundEnd?.({
          scene: gameScene,
          board: mainboard,
          player: {
            model: { gainGold: (amount: number) => (gained += amount) },
          } as unknown as PlayerObject,
          won,
          count,
        });
        random.mockRestore();
        expect(gained).toBe(gold);
      }
    );
  });

  // TODO: implement calculateDamage tests
  describe.skip('fire', () => {});

  // TODO: implement calculateDamage tests
  describe.skip('fighting', () => {});

  describe('water', () => {
    test('should apply effects to water-types', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'gyarados', location: { x: 0, y: 3 } },
            { name: 'mudkip', location: { x: 1, y: 3 } },
            { name: 'mareanie', location: { x: 2, y: 3 } },
            { name: 'rotom_wash', location: { x: 3, y: 3 } },
            { name: 'lapras', location: { x: 4, y: 3 } },
          ],
          synergies: [['water', 1]],
        }),
      });

      const waterTypes = [
        getPokemonInScene(scene, 'gyarados'),
        getPokemonInScene(scene, 'mudkip'),
        getPokemonInScene(scene, 'mareanie'),
        getPokemonInScene(scene, 'rotom_wash'),
        getPokemonInScene(scene, 'lapras'),
      ];

      waterTypes.forEach((mon) => {
        // HP and PP so we can know the heal/PP up worked
        mon.currentHP = 1;
        mon.currentPP = 0;
      });

      // the first rain is at the start of combat
      waterTypes.forEach((mon) => {
        expect(mon.statChanges.speed).toBe(1);
      });

      tick(scene, 10000);

      waterTypes.forEach((mon) => {
        expect(mon.statChanges.speed).toBe(2);
        expect(mon.currentHP).toBe(Math.round(mon.maxHP * 0.15) + 1);
        expect(mon.statChanges.defense).toBe(2);
        if (mon.maxPP) {
          expect(mon.currentPP).toBe(2);
        }
        expect(mon.statChanges.specDefense).toBe(2);
      });

      tick(scene, 10000);

      // should apply again
      waterTypes.forEach((mon) => {
        // don't really need to check all of them...
        expect(mon.statChanges.speed).toBe(3);
      });
    });

    test('should only apply effects based on existing water-types', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'gyarados', location: { x: 0, y: 3 } }],
          synergies: [['water', 1]],
        }),
      });

      const gyarados = getPokemonInScene(scene, 'gyarados');
      // lower HP and PP so we can see the heal doesn't work
      gyarados.currentHP = 1;
      gyarados.currentPP = 0;

      tick(scene, 10000);

      expect(gyarados.statChanges.speed).toBe(2);
      expect(gyarados.currentHP).toBe(1);
      expect(gyarados.statChanges.defense).toBe(0);
      expect(gyarados.currentPP).toBe(0);
      expect(gyarados.statChanges.specDefense).toBe(0);

      tick(scene, 10000);
    });

    test('should apply effects faster at higher tiers', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'magikarp', location: { x: 0, y: 3 } }],
          synergies: [['water', 5]],
        }),
      });

      const magikarp = getPokemonInScene(scene, 'magikarp');
      magikarp.currentHP = 1;
      magikarp.currentPP = 0;

      expect(magikarp.statChanges.speed).toBe(1);
      tick(scene, 6000);
      expect(magikarp.statChanges.speed).toBe(2);
    });

    test('should not apply effects to non-water-types or enemies', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'abra', location: { x: 0, y: 3 } },
            { name: 'magikarp', location: { x: 1, y: 3 } },
          ],
          synergies: [['water', 1]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'mudkip', location: { x: 0, y: 3 } }],
        }),
      });

      const allyAbra = getPokemonInScene(scene, 'abra');
      const enemyMudkip = getPokemonInScene(scene, 'mudkip');

      tick(scene, 10000);

      expect(allyAbra.statChanges.speed).toBe(0);
      expect(enemyMudkip.statChanges.speed).toBe(0);
    });
  });

  describe('dragon', () => {
    const attack = (isAttack?: boolean) => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'garchomp', location: { x: 0, y: 3 } }],
          synergies: [['dragon', 3]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'blissey', location: { x: 0, y: 3 } }],
        }),
      });
      const blissey = getPokemonInScene(scene, 'blissey');
      scene.causeDamage(
        getPokemonInScene(scene, 'garchomp'),
        blissey,
        { trueDamage: 100 },
        { isAttack }
      );
      return blissey.maxHP - blissey.currentHP;
    };

    test('should boost damage from moves', () => {
      expect(attack()).toBe(150);
    });

    test('should not boost basic attacks', () => {
      expect(attack(true)).toBe(100);
    });
  });

  // TODO: implement calculateDamage tests
  describe('flying', () => {
    const setUp = (count: number) => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'garchomp', location: { x: 0, y: 3 } }],
          synergies: [['ground', 2]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [
            { name: 'blissey', location: { x: 0, y: 3 } },
            { name: 'chesnaught', location: { x: 1, y: 3 } },
          ],
          synergies: [['flying', count]],
        }),
      });
      return {
        garchomp: getPokemonInScene(scene, 'garchomp'),
        blissey: getPokemonInScene(scene, 'blissey'),
        chesnaught: getPokemonInScene(scene, 'chesnaught'),
      };
    };

    test.each([
      [2, 85],
      [3, 75],
      [4, 65],
    ])(
      'at %i, should let %i% of area damage through to the whole team',
      (count, percent) => {
        const { garchomp, blissey } = setUp(count);
        scene.causeDamage(
          garchomp,
          blissey,
          { trueDamage: 100 },
          { isAOE: true, triggerEvents: false }
        );
        expect(blissey.maxHP - blissey.currentHP).toBe(percent);
      }
    );

    test('should reduce splash from Ground, but not the hit itself', () => {
      const { garchomp, blissey, chesnaught } = setUp(4);
      scene.causeDamage(garchomp, blissey, { trueDamage: 400 });
      expect(blissey.maxHP - blissey.currentHP).toBe(400);
      expect(chesnaught.maxHP - chesnaught.currentHP).toBe(65);
    });
  });

  describe('grass', () => {
    test('should heal grass-types when dealing damage and deal damage to all enemies', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'chesnaught', location: { x: 0, y: 3 } }],
          synergies: [['grass', 2]],
        }),
      });

      const chesnaught = getPokemonInScene(scene, 'chesnaught');
      const enemyPokemon = getPokemonInScene(
        scene,
        ({ side }) => side === 'enemy'
      );

      // set Chesnaught to not be full HP
      chesnaught.currentHP = 1;

      // make it do some damage
      scene.causeDamage(
        chesnaught,
        enemyPokemon,
        { trueDamage: 100 },
        { triggerEvents: true }
      );

      // Should have healed Chesnaught
      expect(chesnaught.currentHP).toEqual(1 + 0.1 * 100);

      // After 4 seconds, should deal damage to enemy.
      const prevEnemyHP = enemyPokemon.currentHP;
      tick(scene, 4000);
      // Deals 100% of the healing received to the target
      expect(enemyPokemon.currentHP).toEqual(prevEnemyHP - 10);

      // should not deal any further damage
      tick(scene, 4000);
      expect(enemyPokemon.currentHP).toEqual(prevEnemyHP - 10);
    });

    test.each([
      [2, 10],
      [3, 15],
      [4, 20],
    ])('at %i, should deal the same damage as it healed', (count, healing) => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'chesnaught', location: { x: 0, y: 3 } }],
          synergies: [['grass', count]],
        }),
      });
      const chesnaught = getPokemonInScene(scene, 'chesnaught');
      const enemy = getPokemonInScene(scene, ({ side }) => side === 'enemy');
      chesnaught.currentHP = 1;
      scene.causeDamage(chesnaught, enemy, { trueDamage: 100 });
      const prevEnemyHP = enemy.currentHP;
      tick(scene, 4000);
      expect(chesnaught.currentHP).toBe(1 + healing);
      expect(enemy.currentHP).toBe(prevEnemyHP - healing);
    });

    test('should deal damage shared among all enemies', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'chesnaught', location: { x: 0, y: 3 } }],
          synergies: [['grass', 2]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [
            { name: 'aegislash', location: { x: 0, y: 3 } },
            { name: 'beedrill', location: { x: 1, y: 3 } },
          ],
        }),
      });

      const chesnaught = getPokemonInScene(scene, 'chesnaught');
      chesnaught.currentHP = 1;

      const enemy1 = getPokemonInScene(scene, 'aegislash');
      const enemy2 = getPokemonInScene(scene, 'beedrill');

      // 200 damage = 20 healing
      scene.causeDamage(
        chesnaught,
        enemy1,
        { trueDamage: 200 },
        { triggerEvents: true }
      );

      tick(scene, 4000);

      // Should have dealt 20 / 2 = 10 damage to each of the enemies
      expect(enemy1.currentHP).toEqual(enemy1.maxHP - 200 - 10);
      expect(enemy2.currentHP).toEqual(enemy2.maxHP - 10);
    });
  });

  test("grass shouldn't heal other types", () => {
    scene = startTestingCombatScene(game, gameScene, {
      player: createPlayer({
        scene: gameScene,
        board: [{ name: 'gyarados', location: { x: 0, y: 3 } }],
        synergies: [['grass', 2]],
      }),
    });
    const gyarados = getPokemonInScene(scene, 'gyarados');
    const enemy = getPokemonInScene(scene, ({ side }) => side === 'enemy');
    gyarados.currentHP = 1;
    scene.causeDamage(gyarados, enemy, { trueDamage: 100 });
    expect(gyarados.currentHP).toBe(1);
  });

  describe('poison', () => {
    test('should poison targets on hit and basic attackers when hit', () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'beedrill', location: { x: 0, y: 3 } }],
          synergies: [['poison', 3]],
        }),
      });
      const beedrill = getPokemonInScene(scene, 'beedrill');
      const enemy = getPokemonInScene(scene, ({ side }) => side === 'enemy');

      scene.causeDamage(beedrill, enemy, { trueDamage: 1 });
      expect(enemy.status.poison?.value).toBe(1);
      scene.causeDamage(enemy, beedrill, { trueDamage: 1 }, { isAttack: true });
      expect(enemy.status.poison?.value).toBe(2);
      // moves don't trigger it
      scene.causeDamage(
        enemy,
        beedrill,
        { trueDamage: 1 },
        { isAttack: false }
      );
      expect(enemy.status.poison?.value).toBe(2);
      expect(beedrill.status.poison).toBeUndefined();
    });

    test.each([
      [3, 5],
      [5, 10],
    ])('at %i, should stack up to %i times', (count, max) => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'beedrill', location: { x: 0, y: 3 } }],
          synergies: [['poison', count]],
        }),
      });
      const beedrill = getPokemonInScene(scene, 'beedrill');
      const enemy = getPokemonInScene(scene, ({ side }) => side === 'enemy');
      for (let i = 0; i < 12; i++) {
        scene.causeDamage(beedrill, enemy, { trueDamage: 1 });
      }
      expect(enemy.status.poison?.value).toBe(max);
    });
  });

  describe.skip('electric', () => {});

  describe.skip('ground', () => {});

  describe('psychic', () => {
    test('should boost stats of isolated psychic-types', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'abra', location: { x: 0, y: 3 } },
            { name: 'aegislash', location: { x: 1, y: 4 } },
          ],
          synergies: [['psychic', 2]],
        }),
      });

      const abra = getPokemonInScene(scene, 'abra');

      expect(abra.statChanges.attack).toBe(1);
      expect(abra.statChanges.specAttack).toBe(1);
      expect(abra.statChanges.defense).toBe(0);
      expect(abra.statChanges.specDefense).toBe(0);
      expect(abra.statChanges.speed).toBe(0);
    });

    test('should not boost stats of non-isolated Pokemon', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'abra', location: { x: 0, y: 3 } },
            { name: 'abra', location: { x: 0, y: 4 } },
          ],
          synergies: [['psychic', 2]],
        }),
      });

      const abra = getPokemonInScene(scene, 'abra');

      expect(abra.statChanges.attack).toBe(0);
      expect(abra.statChanges.specAttack).toBe(0);
      expect(abra.statChanges.defense).toBe(0);
      expect(abra.statChanges.specDefense).toBe(0);
      expect(abra.statChanges.speed).toBe(0);
    });

    test('should not boost stats of non-psychic-types', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'aegislash', location: { x: 0, y: 3 } }],
          synergies: [['psychic', 2]],
        }),
      });

      const aegislash = getPokemonInScene(scene, 'aegislash');

      expect(aegislash.statChanges.attack).toBe(0);
      expect(aegislash.statChanges.specAttack).toBe(0);
      expect(aegislash.statChanges.defense).toBe(0);
      expect(aegislash.statChanges.specDefense).toBe(0);
      expect(aegislash.statChanges.speed).toBe(0);
    });

    test('should not boost enemy stats', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['psychic', 3]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'aegislash', location: { x: 0, y: 3 } }],
        }),
      });

      const aegislash = getPokemonInScene(scene, 'aegislash');

      expect(aegislash.statChanges.attack).toBe(0);
      expect(aegislash.statChanges.specAttack).toBe(0);
      expect(aegislash.statChanges.defense).toBe(0);
      expect(aegislash.statChanges.specDefense).toBe(0);
      expect(aegislash.statChanges.speed).toBe(0);
    });

    test('should boost more stats at tier 2', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['psychic', 3]],
        }),
      });

      const abra = getPokemonInScene(scene, 'abra');

      expect(abra.statChanges.attack).toBe(1);
      expect(abra.statChanges.specAttack).toBe(1);
      expect(abra.statChanges.defense).toBe(1);
      expect(abra.statChanges.specDefense).toBe(1);
      expect(abra.statChanges.speed).toBe(0);
    });

    test('should boost more stats at tier 3', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['psychic', 4]],
        }),
      });

      const abra = getPokemonInScene(scene, 'abra');

      expect(abra.statChanges.attack).toBe(1);
      expect(abra.statChanges.specAttack).toBe(1);
      expect(abra.statChanges.defense).toBe(1);
      expect(abra.statChanges.specDefense).toBe(1);
      expect(abra.statChanges.speed).toBe(1);
    });
  });

  describe.skip('rock', () => {});

  describe('ice', () => {
    test('should deal damage to enemies and not slow at tier 1', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['ice', 2]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'aegislash', location: { x: 0, y: 3 } }],
        }),
      });

      const aegislash = getPokemonInScene(scene, 'aegislash');
      expect(aegislash.currentHP).toBeLessThan(aegislash.maxHP);
      expect(aegislash.statChanges.speed).toBe(0);
    });

    test('should not damage allies', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['ice', 2]],
        }),
      });

      const abra = getPokemonInScene(scene, 'abra');

      expect(abra.currentHP).toBe(abra.maxHP);
      expect(abra.statChanges.speed).toBe(0);
    });

    test('should damage and slow at tier 2 ', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [{ name: 'abra', location: { x: 0, y: 3 } }],
          synergies: [['ice', 3]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'aegislash', location: { x: 0, y: 3 } }],
        }),
      });

      const aegislash = getPokemonInScene(scene, 'aegislash');

      expect(aegislash.currentHP).toBeLessThan(aegislash.maxHP);
      expect(aegislash.statChanges.speed).toBe(-1);
    });
  });

  describe('bug', () => {
    test('should copy the least evolved bug-type Pokemon at tier 1', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'weedle', location: { x: 0, y: 0 } },
            { name: 'kakuna', location: { x: 1, y: 0 } },
          ],
          synergies: [['bug', 3]],
        }),
      });

      const boardMons = mapPokemonCoords(scene.board).filter(
        ({ pokemon }) => pokemon.side === 'player'
      );

      // There should be an extra Pokemon, which is a weedle
      expect(boardMons.length).toBe(3);
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'weedle').length
      ).toBe(2);
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'kakuna').length
      ).toBe(1);
    });

    test('should prioritise lower-cost Pokemon over higher-cost ones', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'larvesta', location: { x: 0, y: 0 } }, // tier 3, stage 1
            { name: 'grubbin', location: { x: 2, y: 0 } }, // tier 1, stage 1
          ],
          synergies: [['bug', 3]],
        }),
      });

      const boardMons = mapPokemonCoords(scene.board).filter(
        ({ pokemon }) => pokemon.side === 'player'
      );
      expect(boardMons.length).toBe(3);
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'larvesta').length
      ).toBe(1);
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'grubbin').length
      ).toBe(2);
    });

    test('should not copy a non-bug type Pokemon', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'abra', location: { x: 0, y: 0 } }, // psychic type
            { name: 'leavanny', location: { x: 1, y: 0 } }, // higher-evolved bug type
          ],
          synergies: [['bug', 3]],
        }),
      });

      const boardMons = mapPokemonCoords(scene.board).filter(
        ({ pokemon }) => pokemon.side === 'player'
      );

      expect(boardMons.length).toBe(3);
      // Abra should not be copied
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'abra').length
      ).toBe(1);
      // But Leavanny should be
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'leavanny').length
      ).toBe(2);
    });

    test('should not copy an enemy Pokemon', async () => {
      scene = startTestingCombatScene(game, gameScene, {
        player: createPlayer({
          scene: gameScene,
          board: [
            { name: 'swadloon', location: { x: 0, y: 0 } }, // higher tier bug type
          ],
          synergies: [['bug', 3]],
        }),
        enemy: createPlayer({
          scene: gameScene,
          board: [{ name: 'weedle', location: { x: 0, y: 0 } }], // enemy bug type
        }),
      });

      const boardMons = mapPokemonCoords(scene.board);

      expect(boardMons.length).toBe(3);
      // Swadloon should be copied
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'swadloon').length
      ).toBe(2);
      // Enemy weedle should not be copied.
      expect(
        boardMons.filter(({ pokemon }) => pokemon.name === 'weedle').length
      ).toBe(1);
    });
  });

  // TODO: write test - this one is complex.
  describe.skip('ghost', () => {});

  // TODO: implement calculateDamage tests
  describe.skip('dark', () => {});

  test.each([
    [3, 30],
    [5, 60],
  ])('Steel (%i) keeps coins between combats', (count, expected) => {
    const player = createPlayer({
      scene: gameScene,
      board: [{ name: 'magnemite', location: { x: 0, y: 3 } }],
      synergies: [['steel', count]],
    });
    scene = startTestingCombatScene(game, gameScene, { player });
    const opponent = getPokemonInScene(scene, 'neutral_only_rattata');
    opponent.takeDamage(opponent.maxHP);

    scene = startTestingCombatScene(game, gameScene, { player });
    tick(scene, 10);
    const gimmighoul = getPokemonInScene(scene, 'gimmighoul');
    gimmighoul.takeDamage(gimmighoul.maxHP);
    expect(player.model.synergyState.steel).toBe(expected);
  });

  // TODO: implement calculateDamage tests
  describe.skip('fairy', () => {});

  describe.skip('sweeper', () => {});

  describe.skip('revenge killer', () => {});

  describe('wallbreaker', () => {
    test.each([
      ['attack', 'defense'],
      ['specAttack', 'specDefense'],
    ] as const)(
      'basic attacks using %s should ignore %s',
      (stat, defenseStat) => {
        scene = startTestingCombatScene(game, gameScene, {
          player: createPlayer({
            scene: gameScene,
            board: [{ name: 'porygon', location: { x: 0, y: 3 } }],
          }),
        });
        const attacker = getPokemonInScene(scene, 'porygon');
        const defender = getPokemonInScene(
          scene,
          ({ side }) => side === 'enemy'
        );
        attacker.basePokemon = {
          ...attacker.basePokemon,
          categories: ['wallbreaker'],
          basicAttack: { range: 1, stat },
        };
        const damageAgainst = (defenses: {
          defense: number;
          specDefense: number;
        }) => {
          defender.basePokemon = { ...defender.basePokemon, ...defenses };
          return synergyData.wallbreaker.calculateDamage?.({
            player: gameScene.humanPlayer,
            attacker,
            defender,
            baseAmount: 100,
            flags: { isAttack: true, isAOE: false },
            side: 'player',
            count: 2,
          });
        };
        const defenses = { defense: 0, specDefense: 0 };
        expect(
          damageAgainst({ ...defenses, [defenseStat]: 200 })
        ).toBeGreaterThan(100);
        const other = defenseStat === 'defense' ? 'specDefense' : 'defense';
        expect(damageAgainst({ ...defenses, [other]: 200 })).toBe(100);
      }
    );
  });

  describe.skip('hazard setter', () => {});

  describe.skip('bulky attacker', () => {});

  describe('wall', () => {
    test.each([
      [2, 40],
      [4, 100],
      [6, 160],
    ])(
      'at %i, should give %i to walls and half to adjacent allies',
      (count, boost) => {
        scene = startTestingCombatScene(game, gameScene, {
          player: createPlayer({
            scene: gameScene,
            board: [
              { name: 'blissey', location: { x: 0, y: 3 } },
              { name: 'gyarados', location: { x: 1, y: 3 } },
            ],
            synergies: [['wall', count]],
          }),
        });
        const added = (name: 'blissey' | 'gyarados') =>
          getPokemonInScene(scene, name).basePokemon.specDefense -
          pokemonData[name].specDefense;
        expect(added('blissey')).toBe(boost);
        expect(added('gyarados')).toBe(boost / 2);
      }
    );
  });

  describe('disruptor', () => {
    test.each([
      { isAttack: true, debuffed: true, bonus: 3 },
      { isAttack: true, debuffed: false, bonus: 1 },
      { isAttack: false, debuffed: true, bonus: 0 },
    ])(
      'with attack: $isAttack and debuffed target: $debuffed, should give $bonus extra PP',
      ({ isAttack, debuffed, bonus }) => {
        scene = startTestingCombatScene(game, gameScene, {
          player: createPlayer({
            scene: gameScene,
            board: [{ name: 'gengar', location: { x: 0, y: 3 } }],
            synergies: [['disruptor', 3]],
          }),
        });
        const gengar = getPokemonInScene(scene, 'gengar');
        const enemy = getPokemonInScene(scene, ({ side }) => side === 'enemy');
        gengar.currentPP = 0;
        if (debuffed) {
          enemy.changeStats({ speed: -1 });
        }
        // too little damage to give any PP by itself
        scene.causeDamage(gengar, enemy, { trueDamage: 0 }, { isAttack });
        expect(gengar.currentPP).toBe(bonus);
      }
    );
  });

  describe.skip('support', () => {});

  describe.skip('pivot', () => {});

  describe.skip('utility', () => {});
});
