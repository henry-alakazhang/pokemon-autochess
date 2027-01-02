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

const defenseStat = 'defense' as const;
const cost = 10;
const damage: MoveDamage = {
  stat: 'attack',
  ratio: 3.25,
};

/**
 * Double Shock - Pawmi line's move
 *
 * Deals heavy damage to a single target, then switches to a faster/lighter version
 */
export const doubleShock = {
  displayName: 'Double Shock',
  type: 'active',
  cost,
  startingPP: 4,
  defenseStat,
  targetting: 'unit',
  get description() {
    return `{{user}} discharges all the electricity from its body to blast a single target, dealing ${describeDamage(damage)} damage. Its next cast becomes Half Shock, which costs half the PP and deals half the damage.`;
  },
  range: 1,
  use({ scene, user, target, onComplete }: MoveConfig<'unit'>) {
    const isHalf = user.moveState === 'half';
    user.moveState = isHalf ? 'full' : 'half';
    user.baseMaxPP = isHalf ? cost : cost / 2;

    // animation: some sparks then a tackle
    const buzz = scene.add
      .sprite(user.x, user.y, 'double-shock')
      .play('double-shock');
    buzz.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      buzz.destroy();
      scene.add.tween({
        targets: [user],
        duration: getTurnDelay(user.basePokemon) * 0.15,
        ...getAttackAnimation(user, getFacing(user, target)),
        yoyo: true,
        ease: 'Power1',
        onYoyo: () => {
          scene.causeDamage(user, target, {
            damage: getMoveDamage(user, damage) * (isHalf ? 0.5 : 1),
            defenseStat,
          });
          onComplete();
        },
      });
    });
  },
} as const satisfies Move;
