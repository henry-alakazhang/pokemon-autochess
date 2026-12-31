import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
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

  test.each([
    ['liechi-berry', 'attack'],
    ['ganlon-berry', 'defense'],
    ['petaya-berry', 'specAttack'],
    ['apicot-berry', 'specDefense'],
    ['salac-berry', 'speed'],
  ] as const)('should raise the stat of the %s holder', (item, stat) => {
    const player = createPlayer({
      scene: gameScene,
      board: [
        { name: 'abra', location: { x: 0, y: 3 } },
        { name: 'gastly', location: { x: 2, y: 3 } },
      ],
    });
    player.model.addItem(item);
    player.model.equipItem(0, player.model.mainboard[0][3]!.id);

    const scene = startTestingCombatScene(game, gameScene, { player });
    const abra = getPokemonInScene(scene, 'abra');
    expect(abra.item).toBe(item);
    expect(abra.statChanges).toEqual({
      attack: 0,
      defense: 0,
      specAttack: 0,
      specDefense: 0,
      speed: 0,
      [stat]: 1,
    });
    expect(abra.basePokemon[stat]).toBeCloseTo(
      pokemonData.abra[stat] * 1.25,
      -0.5
    );
    expect(getPokemonInScene(scene, 'gastly').statChanges[stat]).toBe(0);
  });

  test('should trigger effects on a Pokemon when it uses its move', () => {
    const player = createPlayer({
      scene: gameScene,
      board: [{ name: 'abra', location: { x: 0, y: 3 } }],
    });
    const scene = startTestingCombatScene(game, gameScene, { player });
    const abra = getPokemonInScene(scene, 'abra');
    const onMoveUse = jest.fn();
    abra.addEffect({ name: 'test', isNegative: false, onMoveUse }, Infinity);
    abra.onMoveUse({
      scene,
      player,
      board: scene.board,
      user: abra,
      selfCoords: { x: 0, y: 3 },
    });
    expect(onMoveUse).toHaveBeenCalledTimes(1);
    expect(onMoveUse).toHaveBeenCalledWith(
      expect.objectContaining({ self: abra, user: abra, stacks: 1 })
    );
  });
});
