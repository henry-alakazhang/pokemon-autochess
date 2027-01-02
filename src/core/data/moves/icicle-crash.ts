import {
  getAttackAnimation,
  getFacing,
  getTurnDelay,
} from '../../../scenes/game/combat/combat.helpers';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';
import * as Tweens from '../../tweens';

const damage: MoveDamage = {
  stat: 'attack',
  ratio: 1.8,
};
const defenseStat = 'defense' as const;

/**
 * Icicle Crash - Mamoswine line's move
 */
export const icicleCrash = {
  displayName: 'Icicle Crash',
  type: 'active',
  targetting: 'unit',
  range: 1,
  cost: 16,
  startingPP: 10,
  defenseStat: 'defense',
  get description() {
    return `{{user}} smashes the target with a massive icicle, dealing ${describeDamage(damage)} physical damage and causing the target to flinch, reducing PP gain until their next move use.`;
  },
  use({ scene, user, target, onComplete }: MoveConfig<'unit'>) {
    Tweens.hop(scene, {
      targets: [user],
      onComplete: () => {
        scene.add.tween({
          targets: [user],
          duration: getTurnDelay(user.basePokemon) * 0.15,
          ...getAttackAnimation(user, getFacing(user, target)),
          yoyo: true,
          ease: 'Power1',
          onYoyo: () => {
            const action = {
              damage: getMoveDamage(user, damage),
              defenseStat,
            };

            const grip = scene.add
              .sprite(target.x, target.y - 36, 'icicle-crash')
              .play('icicle-crash');
            grip.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
              grip.destroy();
            });
            scene.causeDamage(user, target, action);
            target.addStatus('ppReduction', 99999);
            onComplete();
          },
        });
      },
    });
  },
} as const satisfies Move;
