import { getNearestTarget } from '../../../scenes/game/combat/combat.helpers';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';
import * as Tweens from '../../tweens';

const defenseStat = 'specDefense' as const;
const damage: MoveDamage = {
  stat: 'specAttack',
  ratio: 1.2,
};

/**
 * Egg Barrage - Exeggcute line's move
 *
 * Fires a barrage of 5 egg bombs at the nearest Pokemon,
 * dealing damage to it and surrounding enemies.
 */
export const eggBarrage = {
  displayName: 'Egg Barrage',
  type: 'active',
  cost: 10,
  startingPP: 4,
  defenseStat,
  targetting: 'unit',
  get description() {
    return `{{user}} rapidly fires 5 eggs at the nearest enemy, each dealing ${describeDamage(damage)} damage to the target and half to adjacent enemies.`;
  },
  range: 99,
  async use({ scene, user, userCoords, onComplete }: MoveConfig<'unit'>) {
    user.addStatus('moveIsActive', 1000);
    const baseDamage = getMoveDamage(user, damage);
    const shootEgg = () => {
      // fetch latest board to include pokemon that died during attack
      const { board } = scene;
      const targetCoords = getNearestTarget(board, userCoords);
      if (!targetCoords) {
        // end
        return;
      }
      const targetPokemon = board[targetCoords.x][targetCoords.y];
      if (!targetPokemon) {
        // end
        return;
      }
      scene.fireProjectile(
        user,
        targetPokemon,
        { key: 'egg', speed: 600 },
        () => {
          // play explosion effect
          const explosion = scene.add
            .sprite(targetPokemon.x, targetPokemon.y, 'explosion')
            .play('explosion')
            .on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
              explosion.destroy();
            });
          // damage applies separately
          scene.causeDamage(
            user,
            targetPokemon,
            {
              damage: baseDamage,
              defenseStat,
            },
            { isAOE: true }
          );

          const possibleTargets = [
            { x: targetCoords.x - 1, y: targetCoords.y }, // left
            { x: targetCoords.x, y: targetCoords.y - 1 }, // up
            { x: targetCoords.x + 1, y: targetCoords.y }, // right
            { x: targetCoords.x, y: targetCoords.y + 1 }, // down
          ];
          scene.causeAOEDamage(user, possibleTargets, {
            damage: baseDamage / 2,
            defenseStat,
          });
        }
      );
    };

    user.addCancellableEvent({
      timer: scene.time.addEvent({
        callback: () => shootEgg(),
        delay: 200,
        repeat: 5,
      }),
    });
    Tweens.spin(scene, {
      targets: [user],
      height: 25,
      width: 25,
      duration: 1000,
      onComplete: () => {
        onComplete();
      },
    });
  },
} as const satisfies Move;
