/** Events emitted on `game.events` for the React UI to listen to */
export const GameEvents = {
  LOAD_PROGRESS: 'loadProgress',
  LOAD_COMPLETE: 'loadComplete',
  EXIT_TO_MENU: 'exitToMenu',
} as const;

export const LOADED_REGISTRY_KEY = 'assetsLoaded';
