import { interpolateLineAOE } from '../../../math.helpers';
import {
  Coords,
  getAngle,
  getFacing,
  optimiseAOE,
} from '../../../scenes/game/combat/combat.helpers';
import { CombatBoard } from '../../../scenes/game/combat/combat.scene';
import { BOARD_WIDTH } from '../../board-size';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';

/**
 * A 2-wide line from user to target. The second lane is on the side closer to the middle of the board.
 */
const getAOE = (targetCoords: Coords, myCoords: Coords) => {
  const isHorizontal =
    Math.abs(targetCoords.x - myCoords.x) >=
    Math.abs(targetCoords.y - myCoords.y);
  // the combat board is square
  const middle = BOARD_WIDTH / 2;
  const offset = isHorizontal
    ? { x: 0, y: myCoords.y < middle ? 1 : -1 }
    : { x: myCoords.x < middle ? 1 : -1, y: 0 };
  return interpolateLineAOE(myCoords, targetCoords).flatMap(({ x, y }) => [
    { x, y },
    { x: x + offset.x, y: y + offset.y },
  ]);
};

const getTarget = (board: CombatBoard, user: Coords) => {
  return optimiseAOE({
    board,
    user,
    range: 99,
    getAOE,
    targetting: 'ground',
    needsEmpty: true,
  });
};

const defenseStat = 'defense' as const;
const damage: MoveDamage = {
  stat: 'attack',
  ratio: 2.8,
};

/**
 * Dragon Rush - Gible line's move
 *
 * Dashes behind / next to the furthest enemy, dealing damage to every target hit
 */
export const dragonRush = {
  displayName: 'Dragon Rush',
  type: 'active',
  cost: 18,
  startingPP: 10,
  defenseStat,
  targetting: 'ground',
  get description() {
    return `{{user}} charges, dashing behind the furthest enemy. It deals ${describeDamage(damage)} damage to every enemy it passes through.`;
  },
  range: 99,
  getAOE,
  getTarget,
  use({
    scene,
    board,
    user,
    userCoords,
    targetCoords,
    onComplete,
  }: MoveConfig<'ground'>) {
    const facing = getFacing(userCoords, targetCoords);
    user.playAnimation(facing);
    // shift the rush animation on the sprite a bit so it's "behind" the sprite
    const offset =
      facing === 'down'
        ? { y: -25 }
        : facing === 'up'
          ? { y: 25 }
          : facing === 'left'
            ? { x: 25 }
            : { x: -25 };
    const rush = scene.add
      .sprite(user.x + (offset.x ?? 0), user.y + (offset.y ?? 0), 'dragon-rush')
      .setDepth(-1)
      .setRotation(getAngle(userCoords, targetCoords))
      .play('dragon-rush');
    user.attach(rush);
    rush.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      rush.destroy();
    });

    // wait through the first bit of the dragon rush animation
    scene.time.addEvent({
      callback: () => {
        let realTarget: Coords | undefined = targetCoords;
        // if target is occupied, find another target
        if (board[realTarget.x][realTarget.y] !== undefined) {
          realTarget = getTarget(board, user);
          if (!realTarget) {
            onComplete();
            return;
          }
        }
        scene.movePokemon(userCoords, realTarget, onComplete);
        scene.causeAOEDamage(user, getAOE(realTarget, userCoords), {
          damage: getMoveDamage(user, damage),
          defenseStat,
        });
        // reset target after movement
        user.currentTarget = undefined;
      },
      delay: 250,
    });
  },
} as const satisfies Move;
