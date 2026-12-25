import { expect, test } from '@jest/globals';
import { getDebugGameMode } from '../core/game-mode';
import { GameState } from '../core/game-state';
import { GameScene } from '../scenes/game/game.scene';
import { createTestingGame } from '../testing/helpers';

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
    expect(view.synergyMarkers.fire?.visible).toBe(true);

    model.sellPokemon(id);
    expect(view.getPokemonAtLocation(board)).toBeUndefined();
    expect(view.synergyMarkers.fire?.visible).toBe(false);

    game.scene.stop(GameScene.KEY);
    model.addPokemon('abra');
    expect(view.getPokemonAtLocation(bench)).toBeUndefined();
  } finally {
    game.destroy(true);
  }
});
