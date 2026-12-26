import { expect, test } from '@jest/globals';
import { getHyperRollGameMode } from './game-mode';
import { GameState } from './game-state';
import type { Player } from './player';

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

test('knocked-out players leave the match but stay listed, last one out first', () => {
  const game = new GameState(getHyperRollGameMode());
  const [, first, second, third] = game.players;
  const knockOut = (player: Player) =>
    player.battleResult(false, { ...game.stage, damage: () => 100 });

  knockOut(first);
  game.advanceRound();
  expect(game.eliminated).toEqual([first]);
  expect(game.players).not.toContain(first);

  knockOut(second);
  knockOut(third);
  game.advanceRound();
  expect(game.eliminated).toEqual([second, third, first]);
  expect(game.players).toHaveLength(5);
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

test('damage is totalled per Pokemon, biggest first, and kept until the next fight', () => {
  const game = new GameState(getHyperRollGameMode());
  expect(game.damageChart).toEqual([]);

  game.beginCombat();
  game.recordDamage('a', 'litwick', 10);
  game.recordDamage('b', 'litwick', 25);
  game.recordDamage('c', 'scizor-1', 0);
  game.recordDamage('a', 'litwick', 30);
  expect(game.damageChart).toEqual([
    { id: 'a', name: 'litwick', amount: 40 },
    { id: 'b', name: 'litwick', amount: 25 },
  ]);

  game.advanceRound();
  expect(game.damageChart).toHaveLength(2);

  game.beginCombat();
  expect(game.damageChart).toEqual([]);
});

test('a fight tracks the opponent, the time left and the result until the next round', () => {
  const game = new GameState(getHyperRollGameMode());
  expect(game.combat).toBeUndefined();
  game.setFightTime(30);
  game.speedUpFight();
  game.endFight('draw');
  expect(game.combat).toBeUndefined();

  game.beginCombat();
  game.startFight('Blue');
  expect(game.combat).toEqual({
    opponentName: 'Blue',
    secondsLeft: 60,
    spedUp: false,
  });

  game.setFightTime(10);
  game.speedUpFight();
  expect(game.combat).toMatchObject({ secondsLeft: 10, spedUp: true });
  expect(game.combat?.result).toBeUndefined();

  game.endFight('enemy');
  expect(game.combat?.result).toBe('enemy');

  game.advanceRound();
  expect(game.combat).toBeUndefined();
});
