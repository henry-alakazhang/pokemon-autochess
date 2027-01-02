import {
  Coords,
  getFacing,
  getGridDistance,
  getOppositeSide,
  inBounds,
  optimiseAOE,
} from '../../../scenes/game/combat/combat.helpers';
import { CombatBoard } from '../../../scenes/game/combat/combat.scene';
import { getCoordinatesForMainboard } from '../../../scenes/game/board-layout';
import { animations } from '../../animations';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';

/**
 * A 2-radius "circle" AOE
 * ordered inside -> out because `use` slices them
 */
const getAOE = ({ x, y }: Coords) => {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
    { x: x - 2, y },
    { x: x + 2, y },
    { x, y: y + 2 },
    { x, y: y - 2 },
    { x: x + 1, y: y + 1 },
    { x: x + 1, y: y - 1 },
    { x: x - 1, y: y + 1 },
    { x: x - 1, y: y - 1 },
  ];
};

const defenseStat = 'defense' as const;
const damage: MoveDamage = {
  stat: 'attack',
  ratio: 2.4,
  flat: [0, 0, 4500],
};

/**
 * Therian Quake - Landorus's move
 *
 * Transforms into Therian Forme and leaps to the enemy backline to damage an area, lowering attack.
 */

export const therianQuake = {
  displayName: 'Therian Quake',
  type: 'active',
  cost: 32,
  startingPP: 24,
  defenseStat,
  targetting: 'ground',
  get description() {
    return `{{user}} leaps into the air and transforms into its Therian Forme. Then it slams down, dealing ${describeDamage(damage)} damage to a large area and Intimidating them, lowering their Attack for 8 seconds. Does more damage when used in Therian Forme.`;
  },
  range: 99,
  getTarget(board: CombatBoard, user: Coords) {
    return optimiseAOE({
      board,
      user,
      range: 99,
      getAOE,
      targetting: 'ground',
      needsEmpty: true,
    });
  },
  getAOE,
  use({
    scene,
    board,
    user,
    userCoords,
    targetCoords,
    onComplete,
  }: MoveConfig<'ground'>) {
    // pick somewhere else to land if a Pokemon has moved into the target
    const landingCoords = board[targetCoords.x][targetCoords.y]
      ? optimiseAOE({
          board,
          user: userCoords,
          range: 99,
          getAOE,
          targetting: 'ground',
          needsEmpty: true,
        })
      : targetCoords;
    if (!landingCoords) {
      onComplete();
      return;
    }

    // immediately swap user to target position so nobody moves into it
    board[landingCoords.x][landingCoords.y] = user;
    board[userCoords.x][userCoords.y] = undefined;

    const facing = getFacing(userCoords, landingCoords);
    user.playAnimation(facing);

    const targetGraphicalCoords = getCoordinatesForMainboard(landingCoords);
    user.move(
      // a bit above the target location
      { x: targetGraphicalCoords.x, y: targetGraphicalCoords.y - 40 },
      {
        duration: getGridDistance(userCoords, landingCoords) * 200,
        onComplete: () => {
          let baseDamage = getMoveDamage(user, damage);
          if (user.texture.key === 'landorus') {
            // if not transformed yet, transform into Landorus Therian
            user.setTexture('landorus_therian');
            user.play('landorus_therian--down');
            user.changeStats({
              attack: +1,
              speed: -1,
            });
          } else {
            // if transformed, deal more damage
            baseDamage *= 1.5;
          }

          user.move(targetGraphicalCoords, {
            ease: 'QuadIn',
            duration: 200,
            onComplete: () => {
              // reset target because user has moved
              user.currentTarget = undefined;
              // move is complete after landing
              onComplete();

              // deal damage!
              const applyToCoords = (coords: Coords) => {
                if (!inBounds(board, coords)) {
                  return;
                }
                const graphics = getCoordinatesForMainboard(coords);
                const rockHitEffect = scene.add
                  // slightly lowered to look like it's on the ground
                  .sprite(graphics.x, graphics.y + 20, 'rock-hit')
                  .play('rock-hit')
                  .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
                    rockHitEffect.destroy();
                  });

                const possibleTarget = board[coords.x][coords.y];
                if (possibleTarget?.side === getOppositeSide(user.side)) {
                  scene.causeDamage(
                    user,
                    possibleTarget,
                    {
                      damage: baseDamage,
                      defenseStat,
                    },
                    { isAOE: true }
                  );
                  possibleTarget.changeStats({ attack: -1 }, 8000);
                }
              };

              // damage is dealt in two waves.
              const allTargets = getAOE(landingCoords);
              // first adjacent tiles...
              allTargets.slice(0, 4).forEach(applyToCoords);
              // then, after those finish playing, tiles one further out
              scene.time.addEvent({
                delay: animations['rock-hit'].duration,
                callback: () => {
                  allTargets.slice(4).forEach(applyToCoords);
                },
              });
            },
          });
        },
      }
    );
  },
} as const satisfies Move;
