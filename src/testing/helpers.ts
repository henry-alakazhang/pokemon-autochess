import { expect } from '@jest/globals';
import { Category } from '../core/game.model';
import { PokemonName } from '../core/pokemon.model';
import { getSynergyTier, synergyTiers } from '../core/synergy-tiers';
import { Coords } from '../scenes/game/combat/combat.helpers';
import {
  CombatScene,
  CombatSceneData,
} from '../scenes/game/combat/combat.scene';
import { GameScene } from '../scenes/game/game.scene';
import { ShopScene } from '../scenes/game/shop.scene';
import { PokemonObject } from '../objects/pokemon.object';

/**
 * Create a testing Phaser.Game.
 * This can probably be shared across multiple test instances... I think.
 *
 * Needs to be destroyed in cleanup hooks.
 */
export async function createTestingGame(): Promise<Phaser.Game> {
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'canvas',
    scene: [
      // Initial scene is nothing.
      class {
        static key = 'InitialScene';
      },
      GameScene,
      ShopScene,
      CombatScene,
    ],
    physics: {
      default: 'arcade',
    },
    dom: {
      createContainer: true,
    },
  });

  // Pause the game timer so tests can trigger manual updates.
  game.pause();

  return game;
}

export function createPlayer({
  scene,
  board,
  synergies = [],
}: {
  scene: GameScene;
  board: ReadonlyArray<{
    readonly name: PokemonName;
    readonly location: Coords;
  }>;
  synergies?: [Category, number][];
}) {
  const player = scene.generateNeutralPlayer({
    name: 'Test',
    board: board.map(({ name, location }) => ({ name, location })),
  });

  // Combat fixtures can exercise a tier without fielding a full team.
  Object.defineProperty(player, 'synergies', {
    value: synergies.map(([category, count]) => ({
      category,
      count,
      tier: getSynergyTier(synergyTiers[category], count),
    })),
  });
  return player;
}

/**
 * Start a testing combat scene and return it.
 * Fills in default players with one pokemon each if not provided.
 *
 * Does not need to be manually cleaned up in cleanup hooks.
 * Calling this again in the next test will trigger
 * shutdown and start the scene afresh.
 */
export function startTestingCombatScene(
  game: Phaser.Game,
  gameScene: GameScene,
  {
    player = createPlayer({
      scene: gameScene,
      board: [{ name: 'neutral_only_rattata', location: { x: 0, y: 3 } }],
    }),
    enemy = createPlayer({
      scene: gameScene,
      board: [{ name: 'neutral_only_rattata', location: { x: 0, y: 3 } }],
    }),
    autoStart = false,
  }: Partial<CombatSceneData>
) {
  game.scene.start(CombatScene.KEY, { player, enemy, autoStart });
  const scene = game.scene.getScene(CombatScene.KEY) as CombatScene;
  scene.time.now = 0;
  return scene;
}

/**
 * Advance a scene's clock by a given amount of time.
 *
 * Triggers all clock events that would occur in between.
 *
 * NOTE: This does NOT trigger combat `onTimer` events with all the times in the delta.
 * If you want to trigger an `onTimer` event, always `tick()` directly to when it would fire.
 */
export function tick(scene: Phaser.Scene, delta: number = 1000) {
  const initialTime = scene.time.now;

  // FIXME: When used with the CombatScene, onTimer effects interact
  // weirdly with updates with delta > 1 second
  //
  // timerEvents are called multiple times in a row due to the delta,
  // (and therefore so are onTimer effects),
  // but the scene "timer" is stored statically, so they're all called
  // with the same "time". This results in onTimers triggering multiple times.
  // To work around this, we need to update up to t-1 second first, then do the rest.
  //
  // Note that this will still NOT correctly trigger combat onTimer events in between.
  // It will only trigger them at t-1 and t seconds (and incorrectly trigger a lot at t-1).
  const firstDelta = delta - 1000;
  if (firstDelta > 0) {
    // Update the scene first
    scene.update(initialTime + firstDelta, firstDelta);
    // Then trigger clock events
    scene.time.preUpdate(initialTime + firstDelta, firstDelta);
    scene.time.update(initialTime + firstDelta, firstDelta);
  }

  // Then trigger one more at the correct time.
  scene.update(initialTime + delta, 1000);
  scene.time.preUpdate(initialTime + delta, 1000);
  scene.time.update(initialTime + delta, 1000);
}

/**
 * Returns the first Pokemon from a combat scene with the given name or
 * that matches a given predicate.
 *
 * Asserts that it exists and fails the test if it isn't there
 **/
export function getPokemonInScene(
  scene: CombatScene,
  condition: PokemonName | ((pokemon: PokemonObject) => boolean)
): PokemonObject {
  const pokemon = scene.board.flat().find((p) => {
    if (!p) {
      return false;
    }

    if (typeof condition === 'function') {
      return condition(p);
    }
    return p?.name === condition;
  });
  expect(pokemon).toBeDefined();
  return pokemon as PokemonObject;
}
