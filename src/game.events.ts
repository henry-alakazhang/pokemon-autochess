import type { ItemName } from './core/data/item.model';
import type { Pokemon } from './core/data/pokemon.model';

/**
 * Events emitted on `game.events` for the React UI to listen to.
 *
 * Only use this to pass UI events around.
 * State should be transferred by the MobX observables.
 **/
export const GameEvents = {
  LOAD_PROGRESS: 'loadProgress',
  LOAD_COMPLETE: 'loadComplete',
  /** Payload: PokemonCardRequest */
  SHOW_POKEMON_CARD: 'showPokemonCard',
  /** Payload (optional): owner of the card */
  HIDE_POKEMON_CARD: 'hidePokemonCard',
} as const;

export interface PokemonCardRequest {
  /** The game object the card is for */
  readonly owner: object;
  readonly pokemon: Pokemon;
  readonly item?: ItemName;
  /** Where to anchor the card, in canvas pixels */
  readonly x: number;
  readonly y: number;
}
