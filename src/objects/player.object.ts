import { autorun, reaction } from 'mobx';
import type {
  Player,
  OwnedPokemon,
  PokemonLocation,
  Purchase,
} from '../core/player';
import {
  getCoordinatesForBonusSlot,
  getCoordinatesForMainboard,
  GRID_Y,
  LEFT_GAP,
} from '../scenes/game/board-layout';
import {
  GameScene,
  getCoordinatesForSideboardIndex,
} from '../scenes/game/game.scene';
import { AIStrategy, getRandomAI, takeEnemyTurn } from '../core/ai';
import { PokemonObject } from './pokemon.object';
import { defaultStyle } from './text.helpers';

function getCoordinates(location: PokemonLocation) {
  switch (location.location) {
    case 'mainboard':
      return getCoordinatesForMainboard(location.coords);
    case 'sideboard':
      return getCoordinatesForSideboardIndex(location.index);
    case 'bonusSlot':
      return getCoordinatesForBonusSlot(location.index);
  }
}

// TODO: Revisit whether this needs to extend GameObject once the player UI moves to React.
export class PlayerObject extends Phaser.GameObjects.GameObject {
  private sprites = new Map<number, PokemonObject>();
  // Track sprites still merging after their Pokemon have been removed from the board.
  private merging = new Set<PokemonObject>();

  get mainboard() {
    return this.model.mainboard.map((column) =>
      column.map((unit) => unit && this.sprites.get(unit.id))
    );
  }

  get sideboard() {
    return this.model.sideboard.map(
      (unit) => unit && this.sprites.get(unit.id)
    );
  }

  get synergies() {
    return this.model.synergies;
  }

  /** Map of extra objects used to display extra out-of-combat state for synergies. */
  extraSynergyObjects: {
    steel?: {
      /** An off-board sprite for gimmighoul */
      sprite: PokemonObject;
      /** A counter for Gimmighoul Coins */
      text: Phaser.GameObjects.Text;
    };
  } = {};

  private aiStrategy: AIStrategy;
  private visible: boolean;

  constructor(
    scene: GameScene,
    readonly model: Player,
    private readonly isHumanPlayer = false
  ) {
    super(scene, 'player');
    this.visible = isHumanPlayer;
    if (!this.isHumanPlayer) {
      this.aiStrategy = getRandomAI();
    }

    if (isHumanPlayer) {
      const animate = (purchase: Purchase) => this.animateEvolution(purchase);
      model.onEvolution = animate;
      this.once(Phaser.GameObjects.Events.DESTROY, () => {
        if (model.onEvolution === animate) {
          model.onEvolution = undefined;
        }
      });
    }

    const stopBoard = autorun(() => {
      const removed = new Set(this.sprites.keys());
      model.mainboard.forEach((column, col) =>
        column.forEach((unit, row) => {
          if (!unit) {
            return;
          }
          removed.delete(unit.id);
          this.placeSprite(unit, {
            location: 'mainboard',
            coords: { x: col, y: row },
          });
        })
      );
      model.bonusSlots.forEach((unit, index) => {
        if (!unit) {
          return;
        }
        removed.delete(unit.id);
        this.placeSprite(unit, { location: 'bonusSlot', index });
      });
      model.sideboard.forEach((unit, index) => {
        if (!unit) {
          return;
        }
        removed.delete(unit.id);
        this.placeSprite(unit, { location: 'sideboard', index });
      });
      for (const id of removed) {
        this.sprites.get(id)!.destroy();
        this.sprites.delete(id);
      }
    });
    const stopSynergies = reaction(
      () => model.synergies,
      () => this.renderSynergies(),
      { fireImmediately: true }
    );
    // PlayerObject has no renderer, so Phaser doesn't put it on the display list.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
      stopBoard();
      stopSynergies();
    });
  }

  update() {
    this.extraSynergyObjects['steel']?.text.setText(
      this.model.synergyState.steel.toString()
    );
  }

  setVisible(visible: boolean): this {
    this.visible = visible;
    for (const sprite of this.merging) {
      this.scene.tweens.killTweensOf(sprite);
      sprite.destroy();
    }
    this.merging.clear();
    // Adjust visibility of all Pokemon
    this.sprites.forEach((sprite) => sprite.setVisible(visible));
    // And all synergy objects
    Object.values(this.extraSynergyObjects)
      .map((synergy) => Object.values(synergy))
      .flat()
      .forEach((object) => object.setVisible?.(visible));
    this.renderSynergies();
    return this;
  }

  private placeSprite(unit: OwnedPokemon, location: PokemonLocation) {
    const position = getCoordinates(location);
    const existing = this.sprites.get(unit.id);
    if (existing) {
      if (existing.x !== position.x || existing.y !== position.y) {
        existing.setPosition(position.x, position.y);
      }
      return existing.setItem(unit.item);
    }
    const sprite = new PokemonObject({
      scene: this.scene,
      ...position,
      name: unit.name,
      side: this.isHumanPlayer ? 'player' : 'enemy',
    })
      .setItem(unit.item)
      .setVisible(this.visible);
    this.scene.add.existing(sprite);
    this.sprites.set(unit.id, sprite);
    return sprite;
  }

  getPokemonAtLocation(location?: PokemonLocation) {
    const unit = location && this.model.at(location);
    return unit && this.sprites.get(unit.id);
  }

  private unitId(sprite: PokemonObject) {
    for (const [id, candidate] of this.sprites) {
      if (candidate === sprite) {
        return id;
      }
    }
  }

  /** Whether it was put on the board by an effect, and isn't one of the player's own Pokemon */
  isSpawned(sprite: PokemonObject) {
    const id = this.unitId(sprite);
    const location = id === undefined ? undefined : this.model.locate(id);
    return !!location && !!this.model.at(location)?.spawnedBy;
  }

  movePokemon(sprite: PokemonObject, location: PokemonLocation) {
    const id = this.unitId(sprite);
    if (id === undefined) {
      return;
    }
    this.model.movePokemon(id, location);
  }

  /** Puts a sprite back in its slot after it's been dragged around */
  resetPosition(sprite: PokemonObject) {
    const id = this.unitId(sprite);
    const location = id === undefined ? undefined : this.model.locate(id);
    if (location) {
      const { x, y } = getCoordinates(location);
      sprite.setPosition(x, y);
    }
  }

  sellPokemon(sprite: PokemonObject) {
    const id = this.unitId(sprite);
    if (id === undefined) {
      return;
    }
    this.model.sellPokemon(id);
  }

  private animateEvolution({ added, index, evolutions }: Purchase) {
    if (!this.visible) {
      return;
    }
    if (index !== -1) {
      this.placeSprite(added, { location: 'sideboard', index });
    }

    // Claim all inputs before the board reaction removes them, including intermediate evolutions.
    const steps = evolutions.map(({ consumed, result, location }) => {
      const evolved = this.placeSprite(result, location).setVisible(false);
      const inputs: PokemonObject[] = [];
      for (const unit of consumed) {
        const sprite = this.sprites.get(unit.id);
        if (sprite) {
          this.sprites.delete(unit.id);
          this.merging.add(sprite);
          inputs.push(sprite);
        }
      }
      return { inputs, evolved };
    });

    const play = (step: number) => {
      const { inputs, evolved } = steps[step];
      const finish = () => {
        if (!evolved.active) {
          return;
        }
        evolved.setVisible(true).setScale(1.5);
        if (step + 1 < steps.length) {
          play(step + 1);
        } else {
          this.scene.add.tween({ targets: [evolved], scale: 1, duration: 400 });
        }
      };

      let remaining = inputs.length;
      if (!remaining) {
        finish();
        return;
      }
      for (const sprite of inputs) {
        sprite.outlineSprite.setVisible(true);
        this.scene.add.tween({ targets: [sprite], scale: 1, duration: 400 });
        sprite.move(evolved, {
          duration: 400,
          onComplete: () => {
            this.merging.delete(sprite);
            sprite.destroy();
            remaining--;
            if (!remaining) {
              finish();
            }
          },
        });
      }
    };
    play(0);
  }

  private renderSynergies() {
    if (!this.visible) {
      // if this is hidden, don't bother rendering synergies.
      return;
    }

    // Add any extra objects we need to render for the synergy
    // TODO: If we have a lot of these, it might be good to define these in the game.model.ts?
    // But putting all the render logic here makes it easier to position it all etc.
    this.renderSteelTypeSynergy();
  }

  private renderSteelTypeSynergy() {
    if (
      !this.synergies.some(
        ({ category, tier }) => category === 'steel' && tier > 0
      )
    ) {
      // If synergy is disabled, hide Gimmighoul
      this.extraSynergyObjects['steel']?.sprite.setVisible(false);
      this.extraSynergyObjects['steel']?.text.setVisible(false);
      return;
    }

    if (this.extraSynergyObjects['steel']) {
      // If synergy is defined and object already exists, show
      this.extraSynergyObjects['steel']?.sprite.setVisible(true);
      this.extraSynergyObjects['steel']?.text.setVisible(true);
      return;
    }

    // Render a Gimmighoul to the left of the grid, above the bonus slots.
    const sprite = this.scene.add.existing(
      new PokemonObject({
        scene: this.scene,
        x: LEFT_GAP.left + LEFT_GAP.width / 2,
        y: GRID_Y - 12,
        name: 'gimmighoul',
        side: 'player',
      })
    );
    const text = this.scene.add.existing(
      new Phaser.GameObjects.Text(
        this.scene,
        LEFT_GAP.left + LEFT_GAP.width / 2,
        GRID_Y + 26,
        this.model.synergyState.steel.toString(),
        defaultStyle
      ).setOrigin(0.5, 0.5)
    );
    this.extraSynergyObjects['steel'] = { sprite, text };
  }

  takeEnemyTurn() {
    takeEnemyTurn(this.model, this.aiStrategy);
  }
}
