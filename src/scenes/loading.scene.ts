import { Scene } from 'phaser';
import { animations } from '../core/animations';
import { allPokemonNames } from '../core/pokemon.model';
import { getBaseTexture } from '../helpers';
import { GameEvents, LOADED_REGISTRY_KEY } from '../game.events';

/**
 * The loading scene
 *
 * Pulls in all the assets and reports progress to the UI through `game.events`.
 * Once loaded, it sits idle until the UI starts the game.
 */
export class LoadingScene extends Scene {
  static readonly KEY = 'LoadingScene';

  constructor() {
    super({
      key: LoadingScene.KEY,
    });
  }

  preload(): void {
    this.load.on('progress', (progress: number) => {
      this.game.events.emit(GameEvents.LOAD_PROGRESS, progress);
    });

    this.load.on('complete', () => {
      this.setupAnimations();
      this.game.registry.set(LOADED_REGISTRY_KEY, true);
      this.game.events.emit(GameEvents.LOAD_COMPLETE);
    });

    this.load.pack('sprites', 'assets/sprite-pack.json');
    this.load.pack('fx', 'assets/fx-pack.json');
    this.load.pack('animations', 'assets/animation-pack.json');
  }

  setupAnimations() {
    allPokemonNames.forEach((name) => {
      const key = getBaseTexture(name);
      if (!this.textures.exists(key)) {
        throw new Error(`Missing textures for ${key}!`);
      }
      this.anims.create({
        key: `${key}--down`,
        frames: this.anims.generateFrameNumbers(key, {
          start: 0,
          end: 3,
        }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: `${key}--left`,
        frames: this.anims.generateFrameNumbers(key, {
          start: 4,
          end: 7,
        }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: `${key}--right`,
        frames: this.anims.generateFrameNumbers(key, {
          start: 8,
          end: 11,
        }),
        frameRate: 6,
        repeat: -1,
      });
      this.anims.create({
        key: `${key}--up`,
        frames: this.anims.generateFrameNumbers(key, {
          start: 12,
          end: 15,
        }),
        frameRate: 6,
        repeat: -1,
      });
    });

    Object.entries(animations).forEach(([key, animation]) => {
      if (!this.textures.exists(animation.texture)) {
        throw new Error(`Missing textures for ${key}!`);
      }
      const start = animation.start || 0;
      this.anims.create({
        defaultTextureKey: animation.texture,
        key,
        frames: this.anims.generateFrameNumbers(animation.texture, {
          start,
          end: start + animation.frames - 1,
        }),
        frameRate: (animation.frames * 1000) / animation.duration,
        repeat: animation.repeat || 0,
      });
    });
  }
}
