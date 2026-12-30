import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';
import { getHyperRollGameMode } from '../../../core/game-mode';
import { GameState } from '../../../core/game-state';
import { pokemonData } from '../../../core/data/pokemon.model';
import {
  createPlayer,
  createTestingGame,
  getPokemonInScene,
  startTestingCombatScene,
} from '../../../testing/helpers';
import { GameScene } from '../game.scene';

describe('CombatScene', () => {
  let game: Phaser.Game;
  let gameScene: GameScene;

  beforeEach(async () => {
    game = await createTestingGame();
    game.scene.start(GameScene.KEY, new GameState(getHyperRollGameMode()));
    gameScene = game.scene.getScene(GameScene.KEY) as GameScene;
  });

  afterEach(() => {
    game.destroy(true);
  });

  test("should give a side the stats from its own bonus slots, but not the other side's", () => {
    const player = createPlayer({
      scene: gameScene,
      board: [{ name: 'abra', location: { x: 0, y: 3 } }],
    });
    const enemy = createPlayer({
      scene: gameScene,
      board: [{ name: 'gastly', location: { x: 0, y: 3 } }],
    });
    player.model.setLevel(9);
    player.model.addPokemon('landorus');
    player.model.movePokemon(player.model.sideboard[0]!.id, {
      location: 'bonusSlot',
      index: 0,
    });

    const scene = startTestingCombatScene(game, gameScene, { player, enemy });
    const { bonusStats } = player.model;
    const abra = getPokemonInScene(scene, 'abra');
    expect(abra.maxHP).toBe(pokemonData.abra.maxHP + bonusStats.maxHP);
    expect(abra.currentHP).toBe(abra.maxHP);
    expect(abra.basePokemon.attack).toBe(
      pokemonData.abra.attack + bonusStats.attack
    );

    const gastly = getPokemonInScene(scene, 'gastly');
    expect(gastly.maxHP).toBe(pokemonData.gastly.maxHP);
    expect(gastly.basePokemon.attack).toBe(pokemonData.gastly.attack);
    expect(scene.board.flat().filter(Boolean)).toHaveLength(2);
  });
});
