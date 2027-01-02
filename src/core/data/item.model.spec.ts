import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';
import { PokemonObject } from '../../objects/pokemon.object';
import { CombatScene } from '../../scenes/game/combat/combat.scene';
import { GameScene } from '../../scenes/game/game.scene';
import {
  createPlayer,
  createTestingGame,
  getPokemonInScene,
  startTestingCombatScene,
  tick,
} from '../../testing/helpers';
import { getHyperRollGameMode } from '../game-mode';
import { GameState } from '../game-state';
import { ItemName } from './item.model';
import {
  ATTACK_GROWTH,
  HP_GROWTH,
  pokemonData,
  PokemonName,
} from './pokemon.model';

describe('Items', () => {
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

  /** A fight between the holder and a Geodude that's right next to it */
  function startFight(item: ItemName, name: PokemonName = 'abra') {
    const player = createPlayer({
      scene: gameScene,
      board: [{ name, location: { x: 0, y: 3 } }],
    });
    player.model.addItem(item);
    player.model.equipItem(0, player.model.mainboard[0][3]!.id);
    const enemy = createPlayer({
      scene: gameScene,
      board: [{ name: 'geodude', location: { x: 0, y: 3 } }],
    });
    const scene = startTestingCombatScene(game, gameScene, { player, enemy });
    return {
      scene,
      holder: getPokemonInScene(scene, name),
      geodude: getPokemonInScene(scene, 'geodude'),
    };
  }

  const hit = (
    scene: CombatScene,
    attacker: PokemonObject,
    defender: PokemonObject,
    defenseStat: 'defense' | 'specDefense' = 'defense'
  ) => {
    const before = defender.currentHP;
    scene.causeDamage(attacker, defender, { damage: 100, defenseStat });
    return before - defender.currentHP;
  };

  test('HP and attacks from items should grow with each evolution', () => {
    const hpBonus = (name: PokemonName) =>
      startFight('leftovers', name).holder.maxHP - pokemonData[name].maxHP;
    expect(hpBonus('abra')).toBeGreaterThan(0);
    expect(hpBonus('kadabra')).toBe(Math.round(hpBonus('abra') * HP_GROWTH));

    const attackBonus = (name: PokemonName) =>
      startFight('scope-lens', name).holder.basePokemon.specAttack -
      pokemonData[name].specAttack;
    expect(attackBonus('abra')).toBeGreaterThan(0);
    expect(attackBonus('kadabra')).toBe(
      Math.round(attackBonus('abra') * ATTACK_GROWTH)
    );
  });

  test('Magnet should give its holder PP every second', () => {
    const { scene, holder } = startFight('magnet');
    holder.currentPP = 0;
    tick(scene, 1000);
    expect(holder.currentPP).toBe(1);
    tick(scene, 1000);
    expect(holder.currentPP).toBe(2);
  });

  test('Scope Lens should let special moves crit, but not physical ones', () => {
    const { scene, holder, geodude } = startFight('scope-lens');
    // enough to survive every hit
    geodude.maxHP = geodude.currentHP = 5000;
    holder.critRate = 0;
    const special = hit(scene, holder, geodude, 'specDefense');
    const physical = hit(scene, holder, geodude, 'defense');
    holder.critRate = 1;
    expect(hit(scene, holder, geodude, 'specDefense')).toBeGreaterThan(special);
    expect(hit(scene, holder, geodude, 'defense')).toBe(physical);
  });

  test('Mystic Water should lower Sp. Def once at a time, then wear off', () => {
    const { scene, holder, geodude } = startFight('mystic-water');
    hit(scene, holder, geodude);
    hit(scene, holder, geodude);
    expect(geodude.statChanges.specDefense).toBe(-1);
    tick(scene, 5000);
    expect(geodude.statChanges.specDefense).toBe(0);
  });

  test('Shed Shell should make enemies attack someone else', () => {
    const { scene, holder, geodude } = startFight('shed-shell');
    const ally = scene.addPokemon('player', { x: 1, y: 2 }, 'gastly');
    geodude.currentTarget = holder;
    holder.currentHP = holder.maxHP * 0.45;
    hit(scene, geodude, holder);
    scene.takeTurn(geodude);
    expect(geodude.currentTarget).toBe(ally);
  });

  test('Sitrus Berry should only heal the first time', () => {
    const { scene, holder, geodude } = startFight('sitrus-berry');
    holder.currentHP = holder.maxHP * 0.5;
    hit(scene, geodude, holder);
    const afterHit = holder.currentHP;
    tick(scene, 5000);
    expect(holder.currentHP).toBeGreaterThan(afterHit);

    holder.currentHP = holder.maxHP * 0.3;
    hit(scene, geodude, holder);
    const afterSecondHit = holder.currentHP;
    tick(scene, 5000);
    expect(holder.currentHP).toBe(afterSecondHit);
  });
});
