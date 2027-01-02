import { CELL_WIDTH, SPRITE_OFFSET_Y } from '../scenes/game/board-layout';
import { Effect, PrepEffect } from '../core/data/game.model';
import type { ItemName } from '../core/data/item.model';
import type { OwnedPokemon } from '../core/player';
import { Pokemon, pokemonData, PokemonName } from '../core/data/pokemon.model';
import {
  NEGATIVE_STATUS,
  Status,
  StatusEffect,
} from '../core/data/status.model';
import { generateId, getBaseTexture } from '../helpers';
import { boundRange } from '../math.helpers';
import { Coords, getTurnDelay } from '../scenes/game/combat/combat.helpers';
import { GameEvents, PokemonCardRequest } from '../game.events';
import { FloatingText } from './floating-text.object';

/** Puts the held item in the bottom right of the cell, from the middle of the sprite */
const ITEM_OFFSET = { x: 21, y: 24 };

interface SpriteParams {
  readonly scene: Phaser.Scene;
  readonly x: number;
  readonly y: number;
  readonly name: PokemonName;
  readonly frame?: string | number;
  readonly side: 'player' | 'enemy';
  /** An effect put it on the board during prep, so it's not one of the player's own Pokemon */
  readonly isSpawned?: boolean;
}

/**
 * Stat changes, calculated as stages like Pokemon
 * Each stage is worth 25% more/less
 *
 * ```
 * 8 = 12/4 (300%)
 * 4 = 8/4 (200%)
 * 2 = 6/4 (150%)
 * 0 = 4/4 (100%)
 * -2 = 4/6 (66%)
 * -4 = 4/8 (50%)
 * -8 = 4/12 (33%)
 * ```
 */
type StatChange =
  | -8
  | -7
  | -6
  | -5
  | -4
  | -3
  | -2
  | -1
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8;
export type ModifiableStat =
  | 'attack'
  | 'defense'
  | 'specAttack'
  | 'specDefense'
  | 'speed';

/** Flat amounts to add to a Pokemon's stats */
export type FlatStats = {
  [k in ModifiableStat | 'maxHP' | 'ppPerSecond']?: number;
};

export type PokemonAnimationType = 'left' | 'right' | 'up' | 'down';

/**
 * Effects that can be applied to individual Pokemon.
 * Requires extra fields for referencing self.
 */
export type PokemonEffect = Effect<{
  self: PokemonObject;
  selfCoords: Coords;
}> &
  PrepEffect<{ self: OwnedPokemon }>;
/**
 * Effects with required params to trigger effects on Pokemon
 */
type EffectParams = Effect<{ selfCoords: Coords }>;

export class PokemonObject extends Phaser.Physics.Arcade.Sprite {
  public static readonly Events = {
    Dead: 'dead',
  } as const;

  /**
   * A hacky little way of adding an outline to a Pokemon.
   * Draws a second, slightly larger sprite which serves as the outline.
   */
  outlineSprite: Phaser.GameObjects.Sprite;
  isOutlined = false;

  name: PokemonName;
  /**
   * The Pokemon that "owns" this one.
   * Used for referencing a Pokemon that summoned another
   */
  owner?: PokemonObject;
  /**
   * The "base" Pokemon for an object.
   * Used for external access to combat stats, move, and other things.
   */
  basePokemon: Pokemon;
  /**
   * The original basePokemon object, reffed straight from the Pokemon data.
   * Used alongside stat changes to calculate the actual basePokemon stats.
   */
  private rawBasePokemon: Pokemon;

  /** HP and PP bars above the Pokemon */
  bars: Phaser.GameObjects.Graphics;
  colorMatrix: Phaser.Display.ColorMatrix;
  blindIcon: Phaser.GameObjects.Image;
  sleepIcon: Phaser.GameObjects.Sprite;
  /** Set this directly to have an item without showing it, like in combat */
  item?: ItemName;
  private itemIcon?: Phaser.GameObjects.Image;
  private rangeCircle?: Phaser.GameObjects.Arc;
  longPress: boolean;

  currentHP: number;
  maxHP: number;
  currentPP: number;
  baseMaxPP: number;
  get maxPP(): number {
    return this.status.ppReduction
      ? Math.floor(this.baseMaxPP * 1.4)
      : this.baseMaxPP;
  }
  shieldHP: number = 0;

  evasion = 0;
  critRate = 0;
  critDamage = 1.5;
  /** Moves that hit this defense can crit. Normally only basic attacks can. */
  moveCritStat?: 'defense' | 'specDefense';
  /** PP gained every second */
  ppPerSecond = 0;
  /** Multiplier on all PP gained */
  ppGain = 1;

  /* some combat specific stuff */
  id: string;
  side: 'player' | 'enemy';
  readonly isSpawned: boolean;
  // todo: remove and just use moveState for everything
  // alternative todo: use DataManager to store this
  // tradeoff for that is less type safety.
  consecutiveAttacks = 0;
  moveState: string | number;
  /** Whatever the held item needs to keep track of */
  itemState = 0;
  currentTarget?: PokemonObject;

  /** Basic (negative) status effects */
  status: {
    [k in Status]?: {
      value?: number;
      duration: number;
    };
  } = {};

  /**
   * More complex effects applied similarly to statuses
   *
   * TODO: Migrate non-special statuses to this form.
   */
  effects: {
    [k: string]: {
      effect: StatusEffect;
      duration: number;
      stacks: number;
    };
  } = {};

  /**
   * Stat changes, calculated as stages like Pokemon (see: StatChanges type def)
   * Note: these are stored as numbers because they can go above/below the cap
   * but they are bounded when used to calculate stats.
   */
  statChanges: { [k in ModifiableStat]: number } = {
    attack: 0,
    defense: 0,
    specAttack: 0,
    specDefense: 0,
    speed: 0,
  };
  /**
   * Stat changes, calcualted as flat additions before stage multiplication
   */
  flatStatChanges: { [k in ModifiableStat]: number } = {
    attack: 0,
    defense: 0,
    specAttack: 0,
    specDefense: 0,
    speed: 0,
  };

  /**
   * State stored for synergies. Each synergy stores whatever it needs to track.
   * TODO: use DataManager for this? Tradeoff is less type safety and less documentation
   */
  synergyState: {
    /** Number of Speed stacks */
    sweeper: number;
    /** Number of Attack stacks */
    revengeKiller: number;
    /** Total stage value of Mech */
    pivot: number;
    /** Number of buffed attacks */
    fighting: number;
    /** Number of enemies KO'd */
    dark: number;
  } = { sweeper: 0, revengeKiller: 0, pivot: 0, fighting: 0, dark: 0 };

  attachments: Phaser.GameObjects.Components.Visible[] = [];

  /** Active things the Pokemon is doing that can be cancelled by CC or death */
  cancellableEvents: {
    timer: Phaser.Time.TimerEvent;
    onCancel?: () => void;
  }[] = [];

  // TODO: clean up messiness in model
  constructor(params: SpriteParams) {
    super(
      params.scene,
      params.x,
      params.y,
      getBaseTexture(params.name),
      params.frame
    );

    // generate a random ID
    this.id = generateId();
    this.name = params.name;
    this.rawBasePokemon = pokemonData[params.name];
    this.basePokemon = this.rawBasePokemon;

    // load data from Pokemon data
    this.maxHP = this.basePokemon.maxHP;
    this.currentHP = this.maxHP;
    if (this.basePokemon.move?.type === 'active') {
      this.baseMaxPP = this.basePokemon.move.cost;
      this.currentPP = this.basePokemon.move.startingPP;
    } else {
      this.baseMaxPP = 0;
      this.currentPP = 0;
    }

    this.side = params.side;
    this.isSpawned = params.isSpawned ?? false;

    this.outlineSprite = this.scene.add
      .sprite(this.x, this.y, this.texture.key, params.frame)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(this.width + 8, this.height + 8)
      .setTintFill(0xffffff)
      .setVisible(false);
    this.attach(this.outlineSprite);
    if (this.basePokemon.shownRange) {
      this.rangeCircle = this.scene.add
        .circle(
          this.x,
          this.y - SPRITE_OFFSET_Y,
          (this.basePokemon.shownRange + 0.5) * CELL_WIDTH * 0.8
        )
        .setStrokeStyle(1, 0xffff00, 0.4)
        .setDepth(-1);
      this.attach(this.rangeCircle);
    }
    this.blindIcon = this.scene.add
      .image(this.x, this.y - 20, 'blind')
      .setDepth(2)
      .setVisible(false);
    this.attach(this.blindIcon);
    this.sleepIcon = this.scene.add
      .sprite(this.x + 10, this.y - 20, 'sleep')
      .setScale(0.5, 0.5)
      .setDepth(2)
      .play('sleep')
      .setVisible(false);
    this.attach(this.sleepIcon);
    this.colorMatrix = this.postFX.addColorMatrix();

    // default state is facing the player
    this.playAnimation('down');

    this.bars = this.scene.add
      .graphics({
        x: this.x,
        y: this.y,
      })
      .setDepth(1);
    this.redrawBars();
    // larger sprites need to be shifted slightly
    if (this.displayHeight === 128) {
      this.setOrigin(0.5, 0.75);
      this.outlineSprite.setOrigin(0.5, 0.75);
    }

    this.setInteractive()
      .on(Phaser.Input.Events.POINTER_DOWN, (event: Phaser.Input.Pointer) => {
        if (event.rightButtonDown()) {
          this.showCard(event.x, event.y);
        } else {
          // Hacky mobile support to make handle right-click via longpress instead.
          this.longPress = true;
          this.scene.time.addEvent({
            delay: 500,
            callback: () => {
              if (this.longPress) {
                this.longPress = false;
                this.showCard(event.x, event.y);
              }
            },
          });
        }
      })
      .on(Phaser.Input.Events.POINTER_UP, () => {
        this.longPress = false;
      });
  }

  initPhysics() {
    // set collision to be a small block in the center
    this.body?.setSize(this.width / 4, this.height / 4, true);
  }

  setPosition(x: number, y: number) {
    super.setPosition(x, y);
    if (this.outlineSprite) {
      this.outlineSprite.setPosition(x, y);
    }
    if (this.bars) {
      this.bars.setPosition(x, y);
    }
    this.itemIcon?.setPosition(x + ITEM_OFFSET.x, y + ITEM_OFFSET.y);
    this.rangeCircle?.setPosition(x, y - SPRITE_OFFSET_Y);
    return this;
  }

  /** Distance from its position to the top of its head, as sprites have empty space above them */
  getHeadOffset() {
    // sprites are drawn at double size, so every second pixel is enough
    for (let y = 0; y < this.height; y += 2) {
      for (let x = 0; x < this.width; x += 2) {
        if (
          this.scene.textures.getPixelAlpha(
            x,
            y,
            this.texture.key,
            this.frame.name
          )
        ) {
          return y - this.displayOriginY;
        }
      }
    }
    return -this.displayOriginY;
  }

  /** Draws it over the other Pokemon while it's being dragged */
  setLifted(lifted: boolean) {
    this.outlineSprite.setDepth(lifted ? 3 : 0);
    this.bars.setDepth(lifted ? 4 : 1);
    this.itemIcon?.setDepth(lifted ? 4 : 1);
    return this.setDepth(lifted ? 3 : 0);
  }

  setVisible(visible: boolean) {
    this.bars.setVisible(visible);
    this.itemIcon?.setVisible(visible && !!this.item);
    this.rangeCircle?.setVisible(visible);
    this.outlineSprite.setVisible(visible && this.isOutlined);
    return super.setVisible(visible);
  }

  /** Changes the item it's holding and shows it. This doesn't apply the item's effects */
  setItem(item?: ItemName) {
    if (item === this.item) {
      return this;
    }
    this.item = item;
    if (item) {
      if (!this.itemIcon) {
        this.itemIcon = this.scene.add
          .image(this.x + ITEM_OFFSET.x, this.y + ITEM_OFFSET.y, item)
          .setDepth(1);
        this.attach(this.itemIcon);
      }
      this.itemIcon.setTexture(item);
    }
    this.itemIcon?.setVisible(this.visible && !!item);
    // An open card would still show the old item
    this.scene.game.events.emit(GameEvents.HIDE_POKEMON_CARD, this);
    return this;
  }

  /** Attaches a visible GameObject so it moves with the PokemonObject */
  attach(object: Phaser.GameObjects.Components.Visible) {
    this.attachments.push(object);
  }

  /** Detaches an attached GameObject */
  detach(object: Phaser.GameObjects.Components.Visible) {
    this.attachments = this.attachments.filter((item) => item !== object);
  }

  addCancellableEvent(event: {
    timer: Phaser.Time.TimerEvent;
    onCancel?: () => void;
  }) {
    this.cancellableEvents.push(event);
  }

  removeCancellableEvent(timer: Phaser.Time.TimerEvent) {
    this.cancellableEvents = this.cancellableEvents.filter(
      (event) => event.timer !== timer
    );
  }

  showCard(x: number, y: number) {
    const request: PokemonCardRequest = {
      owner: this,
      pokemon: this.basePokemon,
      item: this.item,
      x: Math.round(x),
      y: Math.round(y),
    };
    this.scene.game.events.emit(GameEvents.SHOW_POKEMON_CARD, request);
  }

  destroy() {
    this.scene?.game.events.emit(GameEvents.HIDE_POKEMON_CARD, this);
    // Only destroy if not part of the scene being destroyed.
    // Otherwise Phaser can throw errors trying to destroy the same thing twice.
    // https://github.com/photonstorm/phaser/issues/5520
    if (
      this.scene &&
      this.scene.scene.settings.status !== Phaser.Scenes.SHUTDOWN
    ) {
      this.outlineSprite.destroy();
      this.bars.destroy();
      this.itemIcon?.destroy();
      this.rangeCircle?.destroy();
    }
    super.destroy();
  }

  redrawBars() {
    this.bars.clear();

    // Narrower than a cell, so neighbours' bars don't touch
    const barWidth = Math.min(this.width, CELL_WIDTH - 8);
    const left = -barWidth / 2;
    const top = -this.height / 2;

    // The stat bars section is 10px tall
    // 1px of top border
    // 5px of hp bar
    // 1px of inner border
    // 2px of pp bar
    // 1 px of bottom border

    // Bar background: black
    this.bars.fillStyle(0x000000, 1);
    this.bars.fillRect(left, top, barWidth, 10);

    // hp bar, inset by 1 pixel
    const hpBarColor = this.isSpawned
      ? 0x999999 // spawned: gray
      : this.side === 'player'
        ? 0x32cd32 // player: green
        : 0xdc143c; // enemy: red
    this.bars.fillStyle(hpBarColor, 1);
    this.bars.fillRect(
      left + 1,
      top + 1,
      (barWidth - 2) * (this.currentHP / this.maxHP),
      5
    );
    // and on top, a slightly transparent shield bar
    if (this.shieldHP > 0) {
      const shieldBarWidth = (barWidth - 2) * (this.shieldHP / this.maxHP);
      this.bars.fillStyle(0xffffff, 0.75);
      this.bars.fillRect(left + 1, top + 1, shieldBarWidth, 5);
    }

    // add little pips in the HP bar every 250 HP
    this.bars.lineStyle(1, 0x000000, 1);
    const width = Math.round((250 / this.maxHP) * (barWidth - 2));
    // if we accidentally end up with a negative HP or a 0 width for each bar,
    // this loop to add increment bars will crash. just skip in that case.
    if (width > 0) {
      for (let x = width; x < barWidth - 2; x += width) {
        // full height bars for 1000 increments
        const y = (x / width) % 4 === 0 ? 6 : 4;
        this.bars.strokeLineShape(
          new Phaser.Geom.Line(left + x, top, left + x, top + y)
        );
      }
    }

    // pp bar
    const ppBarColor = this.status.ppReduction
      ? 0x666666 // pp reduced: gray
      : 0x67aacb; // normal: sky blue
    this.bars.fillStyle(ppBarColor, 1);
    this.bars.fillRect(
      left + 1,
      top + 7, // offset by 6 to put below the HP bar
      this.maxPP
        ? Math.max(0, barWidth * (this.currentPP / this.maxPP) - 2) // use current PP if available
        : 0, // empty if no PP
      2
    );

    this.blindIcon.setVisible(!!this.status.blind);
    this.sleepIcon.setVisible(!!this.status.sleep);

    // Display stun via grayscaling the unit.
    if (this.status.paralyse) {
      this.colorMatrix.grayscale(1);
    } else {
      this.colorMatrix.grayscale(0);
    }
  }

  public playAnimation(type: PokemonAnimationType) {
    this.play(`${this.texture.key}--${type}`);
    this.outlineSprite.play(`${this.texture.key}--${type}`);
  }

  public move(
    { x, y }: Coords,
    {
      onComplete,
      duration,
      ease = 'Quad',
    }: { onComplete?: () => void; duration?: number; ease?: string } = {}
  ) {
    this.scene.add.tween({
      targets: [this, this.bars, ...this.attachments],
      duration: duration ?? getTurnDelay(this.basePokemon) * 0.75,
      // add delta so the bars / attachments / etc move properly too
      x: `+=${x - this.x}`,
      y: `+=${y - this.y}`,
      ease,
      onComplete: () => {
        this.setPosition(x, y);
        if (onComplete) {
          onComplete();
        }
      },
    });
  }

  /**
   * Applies a temp HP shield to this Pokemon.
   * Shields do not have an expiry or duration,
   * but they do not stack (refreshes if higher),
   * and cannot exceed Pokemon max HP.
   */
  public applyShield(amount: number) {
    this.shieldHP = boundRange(amount, this.shieldHP, this.maxHP);
    this.redrawBars();
  }

  /**
   * Cause this pokemon to heal health.
   * Returns actual healing done.
   */
  public heal(amount: number): number {
    if (amount < 0 || this.currentHP <= 0) {
      return 0;
    }

    const mult = 1 - (this.status.healReduction?.value ?? 0);

    const prevHP = this.currentHP;
    this.currentHP = Math.min(
      this.maxHP,
      Math.round(this.currentHP + amount * mult)
    );
    this.redrawBars();

    return this.currentHP - prevHP;
  }

  /**
   * Cause this pokemon to deal damage
   * Triggers effects that happen on attack, such as mana generation
   */
  public dealDamage(
    amount: number,
    { isAttack = false }: { isAttack?: boolean } = {}
  ) {
    if (isAttack) {
      // 5% of damage, capped at 2
      this.addPP(Math.min(2, amount * 0.05));
      this.redrawBars();
    }
  }

  /**
   * Cause this pokemon to take damage. Adjusts health and displays visual markers.
   */
  public takeDamage(
    amount: number,
    {
      crit = false,
      tint = 0xdddddd, // slight darken
    }: {
      crit?: boolean;
      /** Color change on hit. Defaults to slightly dark */ tint?: number;
    } = {}
  ) {
    if (amount < 0 || this.currentHP <= 0) {
      return;
    }

    // Deal damage to shield first (regardless of whether it exists)
    this.shieldHP = this.shieldHP - amount;
    if (this.shieldHP <= 0) {
      // Excess damage is dealt to HP
      this.currentHP = Math.max(0, this.currentHP + this.shieldHP);
      this.shieldHP = 0;
    }
    this.redrawBars();

    // display damage text
    this.scene.add.existing(
      new FloatingText(
        this.scene,
        this.x,
        this.y,
        `${amount}${crit ? '!' : ''}`,
        crit ? 'large' : 'small'
      )
    );
    // play flash effect
    this.scene.add.tween({
      targets: this,
      duration: 66,
      alpha: 0.9,
      onStart: () => this.setTint(tint),
      onComplete: () => this.clearTint(),
    });

    // TODO: move this somewhere more appropriate?
    if (this.currentHP === 0) {
      // destroy UI elements first
      this.bars.destroy();
      this.blindIcon.destroy();
      this.sleepIcon.destroy();
      this.emit(PokemonObject.Events.Dead);
      // add fade-out animation
      this.scene.add.tween({
        targets: [this, this.attachments],
        duration: 600,
        ease: 'Exponential.Out',
        alpha: 0,
        onComplete: () => {
          // disable and hide
          // don't destroy because if any leftover events
          // try to manipulate the Pokemon or object,
          // they might crash the game
          this.setActive(false);
          this.setVisible(false);

          // hide all attachments
          this.attachments.forEach((object) => object.setVisible(false));
          // and all active timers
          this.cancellableEvents.forEach((event) => event.timer.remove());
          // and any tweens that are running on this
          this.scene.tweens.getTweensOf(this).forEach((tween) => tween.stop());
        },
        callbackScope: this,
      });
    }
  }

  public addPP(amount: number): this {
    // move is active - can't gain PP
    if (this.status.moveIsActive) {
      return this;
    }

    if (this.currentPP < this.maxPP) {
      this.currentPP = Math.min(
        this.maxPP,
        this.currentPP + amount * this.ppGain
      );
    }
    return this;
  }

  public toggleOutline(): this {
    this.isOutlined = !this.isOutlined;
    this.outlineSprite.setVisible(this.isOutlined);
    return this;
  }

  /**
   * Adjust any of a Pokemon's stats by a provided %
   */
  public changeStats(
    changes: {
      [k in ModifiableStat]?: StatChange;
    },
    duration?: number
  ) {
    // apply any changes that are provided
    (Object.entries(changes) as [ModifiableStat, StatChange][]).forEach(
      ([stat, change]) => {
        this.statChanges[stat] += change;
      }
    );

    this.recalculateStats();

    // if doesn't last forever, set the inverse after some time
    if (duration) {
      this.scene.time.addEvent({
        delay: duration,
        callback: () => {
          this.changeStats({
            attack: (changes.attack ? -changes.attack : 0) as StatChange,
            defense: (changes.defense ? -changes.defense : 0) as StatChange,
            specAttack: (changes.specAttack
              ? -changes.specAttack
              : 0) as StatChange,
            specDefense: (changes.specDefense
              ? -changes.specDefense
              : 0) as StatChange,
            speed: (changes.speed ? -changes.speed : 0) as StatChange,
          });
        },
      });
    }
  }

  /**
   * Adjust any of a Pokemon's stats by a provided flat amount
   */
  public addStats({
    maxHP = 0,
    attack = 0,
    defense = 0,
    specAttack = 0,
    specDefense = 0,
    speed = 0,
    ppPerSecond = 0,
  }: FlatStats) {
    this.flatStatChanges.attack += attack;
    this.flatStatChanges.defense += defense;
    this.flatStatChanges.specAttack += specAttack;
    this.flatStatChanges.specDefense += specDefense;
    this.flatStatChanges.speed += speed;
    this.ppPerSecond += ppPerSecond;

    // update max and current HP immediately
    this.maxHP += maxHP;
    this.currentHP += maxHP;

    this.recalculateStats();
  }

  /**
   * Recalculates the Pokemon's base stats based on their raw base stats,
   * flat stat adjustments and stat multiplier stages
   */
  private recalculateStats() {
    /**
     * Returns % change for a given stat stage
     *
     * stage + 4 / 4 for positive (ie. each boost gives a flat 25% increase)
     * 4 / stage - 4 for negative (ie. each drop gives a 1/1.25 decrease)
     *
     * Capped at +8 and -8 on either side.
     */
    const getChange = (stage: number) => {
      // unaffected by stat reductions if immune to negative statuses
      if (this.status.statusImmunity && stage < 0) {
        return 1;
      }

      const boundedStage = boundRange(stage, -8, 8);
      return boundedStage > 0
        ? (boundedStage + 4) / 4
        : 4 / Math.abs(boundedStage - 4);
    };

    this.basePokemon = {
      ...this.basePokemon,
      maxHP: this.maxHP,
      attack:
        (this.rawBasePokemon.attack + this.flatStatChanges.attack) *
        getChange(this.statChanges.attack),
      defense:
        (this.rawBasePokemon.defense + this.flatStatChanges.defense) *
        getChange(this.statChanges.defense),
      specAttack:
        (this.rawBasePokemon.specAttack + this.flatStatChanges.specAttack) *
        getChange(this.statChanges.specAttack),
      specDefense:
        (this.rawBasePokemon.specDefense + this.flatStatChanges.specDefense) *
        getChange(this.statChanges.specDefense),
      speed:
        (this.rawBasePokemon.speed + this.flatStatChanges.speed) *
        getChange(this.statChanges.speed),
    };
  }

  /**
   * Add a temporary passive effect to a Pokemon.
   *
   * By default, the same status will always overwrite its previous state,
   * increase stacks, and reset the duration.
   *
   * If you want stacks to fall off independently, set unique names.
   */
  public addEffect(effect: StatusEffect, duration: number): this {
    if (effect.isNegative && this.status.statusImmunity) {
      return this;
    }

    // Merge and override existing effect, and update its duration
    const key = effect.name;
    this.effects[key] = {
      ...(this.effects[key]?.effect ?? {}),
      effect,
      duration,
      stacks: (this.effects[key]?.stacks ?? 0) + 1,
    };
    this.redrawBars();
    return this;
  }

  /**
   * Add a status effect
   */
  public addStatus(
    status: Status,
    duration: number,
    value?: number | ((prev?: number) => number)
  ): this {
    if (NEGATIVE_STATUS.includes(status) && this.status.statusImmunity) {
      return this;
    }

    // disabling statuses can interrupt stuff
    if (status === 'paralyse' || status === 'sleep') {
      const events = this.cancellableEvents;
      this.cancellableEvents = [];
      events.forEach((event) => {
        event.timer.remove();
        event.onCancel?.();
      });
    }

    this.status[status] = {
      value:
        typeof value === 'number' ? value : value?.(this.status[status]?.value),
      duration,
    };
    this.redrawBars();
    return this;
  }

  public updateStatuses(timeElapsed: number) {
    if (this.status.poison) {
      this.takeDamage(
        Math.floor((this.maxHP * (this.status.poison?.value ?? 0)) / 100),
        {
          // purple flash for poison damage
          tint: 0xc060c0,
        }
      );
    }

    // reduce the duration of each status and effect
    (Object.keys(this.status) as Status[]).forEach((s: Status) => {
      const statusValue = this.status[s];
      if (statusValue) {
        statusValue.duration -= timeElapsed;
        if (statusValue.duration <= 0) {
          delete this.status[s];
        }
      }
    });

    Object.keys(this.effects).forEach((e: string) => {
      const effect = this.effects[e];
      if (effect) {
        effect.duration -= timeElapsed;
        if (effect.duration <= 0) {
          delete this.effects[e];
        }
      }
    });

    this.redrawBars();
  }

  public purgeNegativeStatuses() {
    NEGATIVE_STATUS.forEach((status) => {
      if (this.status[status]) {
        delete this.status[status];
      }
    });
    Object.entries(this.effects).forEach(([key, value]) => {
      if (value.effect.isNegative) {
        delete this.effects[key];
      }
    });
    this.redrawBars();
  }

  public canUseMove(): boolean {
    if (this.basePokemon.move?.type !== 'active') {
      return false;
    }

    return this.currentPP >= this.maxPP;
  }

  // Effect methods
  // These are written as arrow functions to make it easier to type them.
  // These trigger all effects that may be attached to the Pokemon
  // via move, status effects and (possibly other stuff?)

  onMoveUse: NonNullable<EffectParams['onMoveUse']> = ({ ...params }) => {
    // Cancel out PP reductions after using a move.
    if (this.status.ppReduction) {
      this.status.ppReduction = undefined;
    }

    Object.values(this.effects).forEach(({ effect }) => {
      effect.onMoveUse?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  onHit: NonNullable<EffectParams['onHit']> = ({ ...params }) => {
    this.basePokemon.move?.onHit?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onHit?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  onBeingHit: NonNullable<EffectParams['onBeingHit']> = ({ ...params }) => {
    this.addPP(Math.min(5, params.damage * 0.015));

    this.basePokemon.move?.onBeingHit?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onBeingHit?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  onDeath: NonNullable<EffectParams['onDeath']> = ({ ...params }) => {
    this.basePokemon.move?.onDeath?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onDeath?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };
  onTurnStart: NonNullable<EffectParams['onTurnStart']> = ({ ...params }) => {
    this.basePokemon.move?.onTurnStart?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onTurnStart?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  onTimer: NonNullable<EffectParams['onTimer']> = ({ ...params }) => {
    if (this.ppPerSecond) {
      this.addPP(this.ppPerSecond).redrawBars();
    }
    this.basePokemon.move?.onTimer?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onTimer?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  onRoundStart: NonNullable<EffectParams['onRoundStart']> = ({ ...params }) => {
    this.basePokemon.move?.onRoundStart?.({
      ...params,
      self: this,
    });
    Object.values(this.effects).forEach(({ effect }) => {
      effect.onRoundStart?.({
        ...params,
        self: this,
        stacks: this.effects[effect.name]?.stacks ?? 0,
      });
    });
  };

  // Doesn't exist
  // onRoundEnd: NonNullable<EffectParams['onRoundEnd']>

  /**
   * Apply damage modifiers from Pokemon and statuses
   * TODO: If this causes perf issues or scaling issues (with multiplicative damage),
   * change to a simple system with flat bonuses and multipliers that scale additively.
   */
  calculateDamage: NonNullable<EffectParams['calculateDamage']> = ({
    ...params
  }) => {
    let newTotal =
      this.basePokemon.move?.calculateDamage?.({
        ...params,
        self: this,
      }) ?? params.baseAmount;
    Object.values(this.effects).forEach(({ effect }) => {
      newTotal =
        effect.calculateDamage?.({
          ...params,
          self: this,
          baseAmount: newTotal,
          stacks: this.effects[effect.name]?.stacks ?? 0,
        }) ?? newTotal;
    });
    return newTotal;
  };
}
