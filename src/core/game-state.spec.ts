import { expect, test } from '@jest/globals';
import { getHyperRollGameMode } from './game-mode';
import { GameState } from './game-state';

test('a match shares one shop pool and levels surviving players between stages', () => {
  const game = new GameState(getHyperRollGameMode());
  const { humanPlayer, players } = game;
  expect(players).toHaveLength(8);
  expect(players.every((player) => player.pool === game.pool)).toBe(true);
  const shop = humanPlayer.currentShop;
  expect(shop.every(Boolean)).toBe(true);
  expect(game.neutralRound).toBe(game.mode.stages[0].neutralRounds![1]);

  game.advanceRound();
  expect(game.stageIndex).toBe(1);
  expect(game.round).toBe(1);
  expect(humanPlayer.currentShop).not.toBe(shop);
  expect(game.players.every((player) => player.level === 1)).toBe(true);

  for (const opponent of players.slice(1)) {
    opponent.battleResult(false, { ...game.stage, damage: () => 100 });
  }
  game.advanceRound();
  expect(game.players).toEqual([humanPlayer]);
  expect(game.result).toBe('win');
});

test.each([true, false])('finishing a campaign with a win: %s', (won) => {
  const mode = getHyperRollGameMode();
  const stage = { ...mode.stages[0], rounds: 2, damage: () => 100 };
  const game = new GameState({ ...mode, isPVE: true, stages: [stage] });
  expect(game.players).toHaveLength(1);
  game.advanceRound();
  expect(game.result).toBeUndefined();
  expect(game.round).toBe(2);

  game.humanPlayer.battleResult(won, game.stage);
  game.advanceRound();
  expect(game.result).toBe(won ? 'win' : 'loss');
  expect(game.stage).toBe(stage);
  expect(game.round).toBe(2);
});

test('placement counts the players still alive when you are knocked out', () => {
  const game = new GameState(getHyperRollGameMode());
  const [human, survivor, ...rest] = game.players;
  for (const player of [human, ...rest]) {
    player.battleResult(false, { ...game.stage, damage: () => 100 });
  }
  game.advanceRound();
  expect(survivor.hp).toBeGreaterThan(0);
  expect(game.result).toBe('loss');
  expect(game.placement).toBe(2);
});

test('combat can only start from the prep phase and always shows your own board', () => {
  const game = new GameState(getHyperRollGameMode());
  const opponent = game.players[1];
  game.watch(opponent);
  expect(game.viewedPlayer).toBe(opponent);
  expect(game.phase).toBe('prep');

  game.beginCombat();
  expect(game.phase).toBe('combat');
  expect(game.viewedPlayer).toBe(game.humanPlayer);

  game.advanceRound();
  expect(game.phase).toBe('prep');
});

test('a finished game stays finished', () => {
  const mode = getHyperRollGameMode();
  const game = new GameState({
    ...mode,
    isPVE: true,
    stages: [mode.stages[0]],
  });
  game.beginCombat();
  game.advanceRound();
  expect(game.phase).toBe('finished');

  game.beginCombat();
  expect(game.phase).toBe('finished');
});

test('the shop opens each round, closes for combat and can only be toggled while preparing', () => {
  const game = new GameState(getHyperRollGameMode());
  expect(game.shopOpen).toBe(true);
  game.toggleShop();
  expect(game.shopOpen).toBe(false);
  game.toggleShop();

  game.beginCombat();
  expect(game.shopOpen).toBe(false);
  game.toggleShop();
  expect(game.shopOpen).toBe(false);

  game.advanceRound();
  expect(game.shopOpen).toBe(true);
});

test('rerolling the shop costs gold and only works while preparing', () => {
  const game = new GameState(getHyperRollGameMode());
  const before = game.humanPlayer.currentShop;
  const gold = game.humanPlayer.gold;
  game.rerollShop();
  expect(game.humanPlayer.gold).toBe(gold - 2);
  expect(game.humanPlayer.currentShop).not.toBe(before);

  game.beginCombat();
  game.rerollShop();
  expect(game.humanPlayer.gold).toBe(gold - 2);
});
