import { Game } from 'phaser';
import { CombatScene } from './scenes/game/combat/combat.scene';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './scenes/game/game.helpers';
import { GameScene } from './scenes/game/game.scene';
import { LoadingScene } from './scenes/loading.scene';

export function createGame(parent: HTMLElement): Game {
  return new Game({
    type: Phaser.AUTO,
    parent,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    scale: { mode: Phaser.Scale.FIT },
    // The board backgrounds are drawn in React, behind the canvas
    transparent: true,
    scene: [LoadingScene, CombatScene, GameScene],
    physics: {
      default: 'arcade',
    },
    dom: {
      createContainer: true,
    },
  });
}
