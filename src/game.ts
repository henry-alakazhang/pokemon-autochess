import { Game } from 'phaser';
import { CombatScene } from './scenes/game/combat/combat.scene';
import { GameScene } from './scenes/game/game.scene';
import { ShopScene } from './scenes/game/shop.scene';
import { LoadingScene } from './scenes/loading.scene';

export function createGame(parent: HTMLElement): Game {
  return new Game({
    type: Phaser.AUTO,
    parent,
    width: 900,
    height: 700,
    scale: { mode: Phaser.Scale.FIT },
    backgroundColor: '#3A4DB5',
    scene: [LoadingScene, CombatScene, GameScene, ShopScene],
    physics: {
      default: 'arcade',
    },
    dom: {
      createContainer: true,
    },
  });
}
