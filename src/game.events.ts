import type { Pokemon } from './core/data/pokemon.model';

/** Events emitted on `game.events` for the React UI to listen to */
export const GameEvents = {
  LOAD_PROGRESS: 'loadProgress',
  LOAD_COMPLETE: 'loadComplete',
  /** Payload: PokemonCardRequest */
  SHOW_POKEMON_CARD: 'showPokemonCard',
  /** Payload: the owner to hide the card for, or nothing to hide any card */
  HIDE_POKEMON_CARD: 'hidePokemonCard',
} as const;

export interface PokemonCardRequest {
  /** The game object the card is for */
  readonly owner: object;
  readonly pokemon: Pokemon;
  /** Where to anchor the card, in canvas pixels */
  readonly x: number;
  readonly y: number;
}
