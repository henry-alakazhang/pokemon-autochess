import { expect, test } from '@jest/globals';
import { getDebugGameMode } from '../core/game-mode';
import { GameState } from '../core/game-state';
import { GameScene } from '../scenes/game/game.scene';
import { createTestingGame } from '../testing/helpers';

function finishTweens(scene: GameScene) {
  for (const tween of scene.tweens.getTweens()) {
    tween.update(0);
    tween.update(1000);
  }
}

test.each([false, true])(
  'chained shop evolution (switch boards: %s)',
  async (switchBoards) => {
    const game = await createTestingGame();
    try {
      const state = new GameState(getDebugGameMode());
      const player = state.humanPlayer;
      player.currentShop[0] = 'litwick';
      for (const name of [
        'lampent',
        'lampent',
        'litwick',
        'litwick',
      ] as const) {
        player.addPokemon(name);
      }
      game.scene.start(GameScene.KEY, state);
      const scene = game.scene.getScene(GameScene.KEY) as GameScene;
      const view = scene.humanPlayer;
      const [lampent, , litwick] = view.sideboard;

      player.buyPokemon(0);
      const evolved = view.sideboard[0]!;
      expect(evolved.name).toBe('chandelure');
      expect(evolved.visible).toBe(false);
      expect(litwick?.active).toBe(true);

      if (switchBoards) {
        view.setVisible(false);
        expect(litwick?.active).toBe(false);
        expect(lampent?.active).toBe(false);
        expect(evolved.visible).toBe(false);
        view.setVisible(true);
        expect(evolved.visible).toBe(true);
        return;
      }

      finishTweens(scene);
      expect(litwick?.active).toBe(false);
      expect(lampent?.active).toBe(true);
      expect(evolved.visible).toBe(false);

      finishTweens(scene);
      expect(lampent?.active).toBe(false);
      expect(evolved.visible).toBe(true);
    } finally {
      game.destroy(true);
    }
  }
);

test('the preparation board follows model changes until the scene shuts down', async () => {
  const game = await createTestingGame();
  try {
    const state = new GameState(getDebugGameMode());
    game.scene.start(GameScene.KEY, state);
    const scene = game.scene.getScene(GameScene.KEY) as GameScene;
    const view = scene.humanPlayer;
    const model = state.humanPlayer;
    expect(view.model).toBe(model);
    const bench = { location: 'sideboard', index: 0 } as const;
    const board = { location: 'mainboard', coords: { x: 2, y: 3 } } as const;

    model.addPokemon('litwick');
    const sprite = view.getPokemonAtLocation(bench);
    expect(sprite?.name).toBe('litwick');
    const id = model.at(bench)!.id;
    model.movePokemon(id, board);
    expect(view.getPokemonAtLocation(bench)).toBeUndefined();
    expect(view.getPokemonAtLocation(board)).toBe(sprite);
    expect(model.synergies.map(({ category }) => category)).toContain('fire');

    model.sellPokemon(id);
    expect(view.getPokemonAtLocation(board)).toBeUndefined();
    expect(model.synergies.map(({ category }) => category)).not.toContain(
      'fire'
    );

    game.scene.stop(GameScene.KEY);
    model.addPokemon('abra');
    expect(view.getPokemonAtLocation(bench)).toBeUndefined();
  } finally {
    game.destroy(true);
  }
});
