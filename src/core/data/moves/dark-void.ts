import { flatten, isDefined } from '../../../helpers';
import { PokemonObject } from '../../../objects/pokemon.object';
import {
  calculateDamage,
  Coords,
  getOppositeSide,
} from '../../../scenes/game/combat/combat.helpers';
import { CombatBoard } from '../../../scenes/game/combat/combat.scene';
import { Move, MoveConfig } from '../move.model';
import * as Tweens from '../../tweens';

const numberOfTargets = [1, 2, 6];
const defenseStat = 'specDefense' as const;

/**
 * Dark Void - Darkrai's move
 *
 * Puts a number of enemies to sleep and drains their HP over time.
 */
export const darkVoid = {
  displayName: 'Dark Void',
  type: 'active',
  cost: 32,
  startingPP: 10,
  defenseStat,
  targetting: 'unit',
  get description() {
    return `{{user}} puts the ${numberOfTargets.join(
      '/'
    )} enemies with highest HP to sleep for 4 seconds, and drains 8% of their HP/s while they sleep.`;
  },
  range: 100,
  getTarget(board: CombatBoard, myCoords: Coords): Coords | undefined {
    return myCoords;
  },
  use({ scene, board, user, onComplete }: MoveConfig<'unit'>) {
    user.addStatus('moveIsActive', 4500);

    Tweens.hop(scene, {
      targets: [user],
      onComplete: () => {
        onComplete();
        const targets = flatten(board)
          .filter(isDefined)
          .filter((pokemon) => pokemon.side === getOppositeSide(user.side))
          // sort by highest current HP
          .sort(
            (a: PokemonObject, b: PokemonObject) => b.currentHP - a.currentHP
          )
          // and pick the highest X targets
          .slice(0, numberOfTargets[user.basePokemon.stage - 1]);
        // todo: add attack graphics
        targets.forEach((target) => {
          target.addStatus('sleep', 4000).addEffect(
            {
              name: 'dark-void',
              // the damage cannot be blocked or purged
              isNegative: false,
              onTimer: ({ self }) => {
                const action = {
                  damage: self.maxHP * 0.08,
                  defenseStat,
                };
                scene.causeDamage(user, self, action, {
                  isAOE: true,
                  triggerEvents: false,
                });
                // FIXME: heal based on damage dealt
                user.heal(calculateDamage(user, self, action) / 2);
              },
            },
            4000
          );
        });
      },
    });
  },
} as const satisfies Move;
