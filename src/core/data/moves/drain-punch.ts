import { calculateDamage } from '../../../scenes/game/combat/combat.helpers';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';

const defenseStat = 'defense' as const;
const bonusDamage: MoveDamage = {
  stat: 'attack',
  ratio: 1,
};

/**
 * Drain Punch - Timburr line's move
 *
 * Attacks with bonus damage and heals the user for half the amount
 */
export const drainPunch = {
  displayName: 'Drain Punch',
  type: 'active',
  cost: 16,
  startingPP: 0,
  defenseStat,
  targetting: 'unit',
  get description() {
    return `{{user}}'s next attack deals ${describeDamage(bonusDamage)} bonus physical damage and recovers {{user}}'s HP by half the bonus damage dealt.`;
  },
  range: 1,
  use({ scene, user, target, onComplete }: MoveConfig<'unit'>) {
    scene.basicAttack(user, target, {
      onHit: () => {
        const punch = scene.add
          .sprite(target.x, target.y, 'punch')
          .play('punch')
          .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            punch.destroy();
          });
        const heal = scene.add
          .sprite(user.x, user.y, 'heal')
          .play('heal')
          .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            heal.destroy();
          });

        const action = {
          damage: getMoveDamage(user, bonusDamage),
          defenseStat,
        };
        scene.causeDamage(user, target, action);
        user.heal(calculateDamage(user, target, action) / 2);
      },
      onComplete,
    });
  },
} as const satisfies Move;
