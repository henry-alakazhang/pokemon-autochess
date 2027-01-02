import { PokemonAnimationType } from '../../../objects/pokemon.object';
import { getFacing } from '../../../scenes/game/combat/combat.helpers';
import {
  describeDamage,
  getMoveDamage,
  Move,
  MoveConfig,
  MoveDamage,
} from '../move.model';

const defenseStat = 'defense' as const;
const damage: MoveDamage = {
  stat: 'attack',
  ratio: 1.25,
};

/**
 * Darkest Lariat - Litten line's move
 *
 * Damages surrounding targets, ignoring defense. Should have a low casting cost.
 */
export const darkestLariat = {
  displayName: 'Darkest Lariat',
  type: 'active',
  cost: 6,
  startingPP: 2,
  range: 1,
  targetting: 'unit',
  defenseStat,
  get description() {
    return `{{user}} spins with both arms, hitting all adjacent enemies for ${describeDamage(damage)} physical damage, plus ${describeDamage(damage, 0.5)} damage that ignores defense. Heals for ${describeDamage(damage, 0.5)}`;
  },
  use({
    scene,
    user,
    userCoords,
    targetCoords,
    onComplete,
  }: MoveConfig<'unit'>) {
    const directions: PokemonAnimationType[] = ['left', 'up', 'right', 'down'];
    const possibleTargets = [
      { x: userCoords.x - 1, y: userCoords.y }, // left
      { x: userCoords.x, y: userCoords.y - 1 }, // up
      { x: userCoords.x + 1, y: userCoords.y }, // right
      { x: userCoords.x, y: userCoords.y + 1 }, // down
    ];
    const startingDirection = getFacing(userCoords, targetCoords);
    const startIndex = directions.indexOf(startingDirection);
    // TODO: graphics: add a dark tornado effect
    scene.tweens.addCounter({
      from: 0,
      to: 4,
      duration: 200,
      onUpdate: (tween) => {
        const index = (startIndex + Math.floor(tween.getValue() ?? 0)) % 4;
        user.playAnimation(directions[index]);
      },
      onComplete: () => {
        user.heal(getMoveDamage(user, damage) * 0.5);
        onComplete();
      },
    });

    const config = { canCrit: true };
    // Base damage
    scene.causeAOEDamage(
      user,
      possibleTargets,
      {
        damage: getMoveDamage(user, damage),
        defenseStat,
      },
      config
    );
    // Additional true damage
    scene.causeAOEDamage(
      user,
      possibleTargets,
      {
        trueDamage: getMoveDamage(user, damage) * 0.5,
      },
      config
    );
  },
} as const satisfies Move;
