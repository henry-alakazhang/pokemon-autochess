import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';
import { getDebugGameMode } from '../../core/game-mode';
import { GameState } from '../../core/game-state';
import type { Player, PokemonLocation } from '../../core/player';
import type { PokemonObject } from '../../objects/pokemon.object';
import { createTestingGame } from '../../testing/helpers';
import {
  CANVAS_HEIGHT,
  getCoordinatesForBonusSlot,
  getCoordinatesForMainboard,
  SHOP_TOP,
} from './board-layout';
import { GameScene, getCoordinatesForSideboardIndex } from './game.scene';

const bench = (index: number): PokemonLocation => ({
  location: 'sideboard',
  index,
});
const board = (x: number, y: number): PokemonLocation => ({
  location: 'mainboard',
  coords: { x, y },
});
const shop = { x: 500, y: SHOP_TOP + 20 };

describe('moving Pokemon around', () => {
  let game: Phaser.Game;
  let scene: GameScene;
  let state: GameState;
  let player: Player;
  let litwick: PokemonObject;

  const benchSlot = getCoordinatesForSideboardIndex;
  const cell = (x: number, y: number) => getCoordinatesForMainboard({ x, y });
  const position = () => ({ x: litwick.x, y: litwick.y });
  const drag = (
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    scene.pressAt(from);
    scene.dragTo(to);
    scene.releaseAt(to);
  };
  const click = (at: { x: number; y: number }) => {
    scene.pressAt(at);
    scene.releaseAt(at);
  };

  beforeEach(async () => {
    game = await createTestingGame();
    state = new GameState(getDebugGameMode());
    player = state.humanPlayer;
    player.addPokemon('litwick');
    player.addPokemon('abra');
    game.scene.start(GameScene.KEY, state);
    scene = game.scene.getScene(GameScene.KEY) as GameScene;
    litwick = scene.humanPlayer.getPokemonAtLocation(bench(0))!;
  });

  afterEach(() => {
    game.destroy(true);
  });

  test('should show the hand only while holding a Pokemon', () => {
    scene.pressAt(benchSlot(0));
    expect(scene.grabHand.visible).toBe(true);
    scene.releaseAt(cell(2, 4));
    expect(scene.grabHand.visible).toBe(false);
  });

  test('should follow the pointer and land where it is dropped', () => {
    const { x, y } = benchSlot(0);
    scene.pressAt({ x: x + 10, y: y + 5 });
    scene.dragTo({ x: 200, y: 300 });
    expect(position()).toEqual({ x: 190, y: 295 });
    scene.releaseAt(cell(2, 4));
    expect(player.at(board(2, 4))?.name).toBe('litwick');
    expect(position()).toEqual(cell(2, 4));
  });

  test('should swap with the Pokemon it is dropped on', () => {
    drag(benchSlot(0), benchSlot(1));
    expect(player.at(bench(0))?.name).toBe('abra');
    expect(player.at(bench(1))?.name).toBe('litwick');
    expect(position()).toEqual(benchSlot(1));
  });

  test.each([
    ['below the canvas', { x: 500, y: CANVAS_HEIGHT + 20 }],
    ['outside the canvas', { x: -50, y: 300 }],
    ["on the opponent's half", cell(2, 0)],
    ['where it started', { x: benchSlot(0).x + 12, y: benchSlot(0).y }],
  ])('should go back when dropped %s', (_, to) => {
    drag(benchSlot(0), to);
    expect(player.at(bench(0))?.name).toBe('litwick');
    expect(position()).toEqual(benchSlot(0));
  });

  test('should go back when the board is full', () => {
    const team = [
      'gastly',
      'seedot',
      'heatran',
      'landorus',
      'skarmory',
      'scyther',
    ] as const;
    team.slice(0, player.teamSize).forEach((name, x) => {
      player.addPokemon(name);
      player.movePokemon(player.at(bench(2))!.id, board(x, 5));
    });
    expect(player.canAddPokemonToMainboard()).toBe(false);
    drag(benchSlot(0), cell(3, 3));
    expect(player.at(board(3, 3))).toBeUndefined();
    expect(position()).toEqual(benchSlot(0));

    // Swapping doesn't add one, so that's still fine
    drag(benchSlot(0), cell(0, 5));
    expect(player.at(board(0, 5))?.name).toBe('litwick');
    expect(player.at(bench(0))?.name).toBe('gastly');
  });

  test('should sell when dropped on the shop', () => {
    const { gold } = player;
    scene.pressAt(benchSlot(0));
    expect(state.heldPokemon).toBeUndefined();
    scene.dragTo(shop);
    expect(state.heldPokemon).toBe('litwick');
    scene.releaseAt(shop);
    expect(state.heldPokemon).toBeUndefined();
    expect(player.at(bench(0))).toBeUndefined();
    expect(player.gold).toBe(gold + player.getSellPrice('litwick'));
  });

  test('should drag spawned units around the board without offering to sell them', () => {
    player.level = 9;
    (['weedle', 'larvesta', 'grubbin'] as const).forEach((name, x) => {
      player.addPokemon(name);
      player.movePokemon(player.at(bench(2))!.id, board(x, 5));
    });
    const copy = player.mainboard.flat().find((unit) => unit?.spawnedBy)!;
    const spot = player.locate(copy.id)!;
    expect(spot.location).toBe('mainboard');
    drag(cell(0, 4), cell(5, 3));
    expect(player.at(board(5, 3))?.id).toBe(copy.id);

    scene.pressAt(cell(5, 3));
    scene.dragTo(shop);
    expect(state.heldPokemon).toBeUndefined();
    scene.releaseAt(shop);
    expect(player.at(board(5, 3))?.id).toBe(copy.id);
  });

  test('should move in and out of a bonus slot once it is open', () => {
    const slot = getCoordinatesForBonusSlot(0);
    drag(benchSlot(0), slot);
    expect(position()).toEqual(benchSlot(0));

    player.level = 9;
    drag(benchSlot(0), slot);
    expect(player.bonusSlots[0]?.name).toBe('litwick');
    expect(position()).toEqual(slot);

    drag(slot, benchSlot(3));
    expect(player.at(bench(3))?.name).toBe('litwick');
  });

  test('should not move with clicks', () => {
    click(benchSlot(0));
    click(cell(1, 3));
    expect(player.at(bench(0))?.name).toBe('litwick');
    expect(position()).toEqual(benchSlot(0));
  });

  test('should let go when the board changes', () => {
    scene.pressAt(benchSlot(0));
    scene.dragTo({ x: 200, y: 300 });
    state.watch(state.players[1]);
    expect(position()).toEqual(benchSlot(0));

    // Your own Pokemon are hidden now, so they can't be picked up
    drag(benchSlot(0), cell(1, 3));
    expect(player.at(bench(0))?.name).toBe('litwick');
  });

  test('should let go when a fight starts', () => {
    scene.pressAt(benchSlot(0));
    scene.dragTo({ x: 200, y: 300 });
    state.beginCombat();
    expect(position()).toEqual(benchSlot(0));

    drag(benchSlot(0), cell(1, 3));
    expect(player.at(bench(0))?.name).toBe('litwick');
  });
});
