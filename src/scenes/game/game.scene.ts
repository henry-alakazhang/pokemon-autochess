import { autorun, reaction } from 'mobx';
import { BENCH_SIZE, BOARD_WIDTH } from '../../core/board-size';
import { Player, PokemonLocation } from '../../core/player';
import { synergyData } from '../../core/data/game.model';
import type { GameState } from '../../core/game-state';
import { GameEvents } from '../../game.events';
import type { NeutralRound } from '../../core/game-mode';
import { flatten, getRandomInArray, isDefined, shuffle } from '../../helpers';
import { PlayerObject } from '../../objects/player.object';
import { PokemonObject } from '../../objects/pokemon.object';
import { titleStyle } from '../../objects/text.helpers';
import { Coords } from './combat/combat.helpers';
import {
  CombatEndEvent,
  CombatScene,
  CombatSceneData,
} from './combat/combat.scene';
import {
  BONUS_SLOTS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CELL_WIDTH,
  GRID_X,
  GRID_Y,
  SHOP_TOP,
  SIDEBOARD_X,
  SIDEBOARD_Y,
  SPRITE_OFFSET_Y,
} from './board-layout';
import { calculateBoardStrength } from './game.helpers';

const CELL_COUNT = BENCH_SIZE;
/** How far the pointer moves before it's a drag and not a click or long press, in canvas pixels */
const DRAG_DISTANCE = 8;
/** How far the hand reaches over the top of the held Pokemon's head */
const HAND_OVERLAP = 10;

/**
 * Returns the graphical x and y coordinates for a spot in the sideboard.
 */
export function getCoordinatesForSideboardIndex(i: number): Coords {
  return {
    x: SIDEBOARD_X + CELL_WIDTH * (i - (CELL_COUNT - 1) / 2),
    y: SIDEBOARD_Y + SPRITE_OFFSET_Y,
  };
}

/**
 * Returns the mainboard x and y coordinates for a graphical coordinate,
 * or `undefined` if the point isn't on the grid
 */
export function getMainboardLocationForCoordinates({
  x,
  y,
}: Coords): PokemonLocation | undefined {
  // the distance to the top of the grid
  const gridStartX = GRID_X - (CELL_WIDTH * BOARD_WIDTH) / 2;
  // the distance to the left edge of the grid
  const gridStartY = GRID_Y - (CELL_WIDTH * BOARD_WIDTH) / 2;
  const gridx = (x - gridStartX) / CELL_WIDTH;
  const gridy = (y - gridStartY) / CELL_WIDTH;

  if (
    gridx < 0 ||
    gridx >= BOARD_WIDTH ||
    gridy < Math.ceil(BOARD_WIDTH / 2) || // you can only put Pokemon in the bottom half of the grid
    gridy >= BOARD_WIDTH
  ) {
    return undefined;
  }

  return {
    location: 'mainboard' as const,
    coords: {
      x: Math.floor(gridx),
      y: Math.floor(gridy),
    },
  };
}

/**
 * Returns the sideboard index for a graphical coordinate,
 * or `undefined` if the point isn't within the sideboard
 */
export function getSideboardLocationForCoordinates({
  x,
  y,
}: Coords): PokemonLocation | undefined {
  // the distance to the top of the sideboard
  if (y < SIDEBOARD_Y - CELL_WIDTH / 2 || y > SIDEBOARD_Y + CELL_WIDTH / 2) {
    return undefined;
  }

  // the distance to the left edge of the sideboard
  const sideboardStartX = SIDEBOARD_X - (CELL_WIDTH * CELL_COUNT) / 2;
  const index = (x - sideboardStartX) / CELL_WIDTH;
  if (index < 0 || index >= CELL_COUNT) {
    return undefined;
  }
  return {
    location: 'sideboard' as const,
    index: Math.floor(index),
  };
}

/** Returns the bonus slot for a graphical coordinate, even if that slot isn't open */
function getBonusSlotForCoordinates({
  x,
  y,
}: Coords): PokemonLocation | undefined {
  const index = BONUS_SLOTS.findIndex(
    (slot) =>
      Math.abs(x - slot.x) <= CELL_WIDTH / 2 &&
      Math.abs(y - slot.y) <= CELL_WIDTH / 2
  );
  return index === -1 ? undefined : { location: 'bonusSlot', index };
}

/** Returns the spot for a Pokemon at a graphical coordinate, or `undefined` if there isn't one */
export function getLocationForCoordinates(coords: Coords) {
  return (
    getMainboardLocationForCoordinates(coords) ||
    getSideboardLocationForCoordinates(coords) ||
    getBonusSlotForCoordinates(coords)
  );
}

/** Returns whether a graphical coordinate is on the bar with the shop, which is where you sell */
function isOverShop({ x, y }: Coords) {
  return x >= 0 && x < CANVAS_WIDTH && y >= SHOP_TOP && y < CANVAS_HEIGHT;
}

export class GameScene extends Phaser.Scene {
  static readonly KEY = 'GameScene';
  private state: GameState;
  private playerViews = new Map<Player, PlayerObject>();

  get players() {
    return this.state.players.map((player) => this.playerViews.get(player)!);
  }

  get currentVisiblePlayer() {
    return this.playerViews.get(this.state.viewedPlayer)!;
  }

  humanPlayer: PlayerObject;
  grabHand: Phaser.GameObjects.Image;
  boardLimitText: Phaser.GameObjects.Text;

  /** The Pokemon under the pointer while it's held down */
  private held?: {
    readonly pokemon: PokemonObject;
    readonly start: Coords;
    /** From the pointer to the middle of the sprite, so it doesn't jump when grabbed */
    readonly offset: Coords;
    /** False until the pointer has moved by DRAG_DISTANCE */
    dragging: boolean;
    /** From the middle of the sprite to the bottom of the hand */
    readonly handOffset: number;
  };

  /** A background for highlighting the valid regions to put Pokemon in */
  prepGridHighlight: Phaser.GameObjects.Shape;
  bonusSlotHighlights: Phaser.GameObjects.Shape[];

  constructor() {
    super({
      key: GameScene.KEY,
    });
  }

  create(state: GameState) {
    this.state = state;
    this.prepGridHighlight = this.add
      .rectangle(
        GRID_X,
        GRID_Y,
        // width: stretches across all columns
        CELL_WIDTH * BOARD_WIDTH,
        // height: half the grid rows
        (CELL_WIDTH * BOARD_WIDTH) / 2,
        // color: ligher colour highlight
        0xffffff,
        // alpha: mostly transparent
        0.2
      )
      // set y-origin to be 0
      // this lets us use the grid x/y as the origin point,
      // and have it cover the bottom of the grid.
      // needs less math.
      .setOrigin(0.5, 0)
      .setZ(-1)
      .setVisible(false);
    this.bonusSlotHighlights = BONUS_SLOTS.map(({ x, y }) =>
      this.add
        .rectangle(x, y, CELL_WIDTH, CELL_WIDTH, 0xffffff, 0.2)
        .setVisible(false)
    );

    this.playerViews.clear();
    state.players.forEach((player) => {
      const view = this.add.existing(
        new PlayerObject(this, player, player === state.humanPlayer)
      );
      this.playerViews.set(player, view);
    });
    this.humanPlayer = this.playerViews.get(state.humanPlayer)!;
    this.boardLimitText = this.add
      .text(GRID_X, GRID_Y + CELL_WIDTH, '', {
        ...titleStyle,
        fontSize: '72px',
        // dark dark grey
        color: '#222',
      })
      // cenetered on the board
      .setOrigin(0.5, 0.5)
      .setDepth(-1);
    const stopBoardLimit = autorun(() => {
      const { deployed, teamSize } = this.humanPlayer.model;
      this.boardLimitText
        .setAlpha(deployed.length < teamSize ? 0.4 : 0.2)
        .setText(`${deployed.length}/${teamSize}`);
    });
    const stopWatching = reaction(
      () => state.viewedPlayer,
      (player, previous) => {
        this.cancelDrag();
        this.playerViews.get(previous)?.setVisible(false);
        this.playerViews.get(player)?.setVisible(true);
        this.boardLimitText.setVisible(player === state.humanPlayer);
      }
    );
    const stopPhase = reaction(
      () => state.phase,
      (phase) => {
        if (phase === 'combat') {
          this.startCombat();
        }
      }
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopBoardLimit();
      stopWatching();
      stopPhase();
      this.cancelDrag();
    });

    this.grabHand = this.add
      .image(0, 0, 'grab-hand')
      // in front of the held Pokemon and its bars
      .setDepth(5)
      .setOrigin(0.5, 1)
      .setVisible(false);

    this.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (event: Phaser.Input.Pointer) => {
        if (event.leftButtonDown()) {
          this.pressAt({ x: event.downX, y: event.downY });
        }
      }
    );
  }

  update() {
    this.players.forEach((player) => player.update());

    // show the places a Pokemon can go while it's being dragged
    const dragging = !!this.held?.dragging;
    this.prepGridHighlight.setVisible(dragging);
    this.bonusSlotHighlights.forEach((highlight, index) =>
      highlight.setVisible(
        dragging && index < this.humanPlayer.model.bonusSlotCount
      )
    );
  }

  async startCombat() {
    this.cancelDrag();
    // take AI player turns
    // note: this will do nothing in PVE game modes
    await Promise.all(
      this.players
        .filter((player) => player !== this.humanPlayer)
        .map((player) => {
          player.model.setTakingTurn(true);
          return new Promise<void>((resolve) => {
            if (window.requestIdleCallback) {
              // use idleCallback so we can render frames between
              // otherwise it will block the entire time,
              // and the `takingTurn` state won't load properly
              window.requestIdleCallback(() => {
                player.takeEnemyTurn();
                player.model.setTakingTurn(false);
                resolve();
              });
            } else {
              // for browsers that don't support it (Safari...)
              player.takeEnemyTurn();
              player.model.setTakingTurn(false);
              resolve();
            }
          });
        })
    );

    this.game.events.emit(GameEvents.HIDE_POKEMON_CARD);
    // hide all the prep-only stuff
    this.currentVisiblePlayer.mainboard.forEach((col) =>
      col.forEach((pokemon) => pokemon?.setVisible(false))
    );
    this.boardLimitText.setVisible(false);
    // TODO: allow interacting with sideboard/shop during combat
    this.input.enabled = false;

    const { neutralRound } = this.state;
    if (neutralRound) {
      // if there's a neutral round, create the neutral round.
      const opponent = this.generateNeutralPlayer(neutralRound);
      this.scene.launch(CombatScene.KEY, {
        player: this.humanPlayer,
        enemy: opponent,
        state: this.state,
      });
      this.scene
        .get(CombatScene.KEY)
        .events.once(
          CombatScene.Events.COMBAT_END,
          ({ winner }: CombatEndEvent) => {
            this.handleCombatResult(this.humanPlayer, winner === 'player');
            // Non-human players win 100% during neutral rounds
            this.players.forEach(
              (player) =>
                player !== this.humanPlayer &&
                this.handleCombatResult(player, true)
            );
          }
        );
      this.scene
        .get(CombatScene.KEY)
        .events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          // clean up fake neutral opponent
          flatten(opponent.mainboard).forEach((pokemon) => pokemon?.destroy());
          opponent.destroy();
          this.startDowntime();
        });
      return;
    }

    // Set up PVP fights
    const pairings = this.matchmakePairings();
    console.log('PAIRINGS', pairings);
    pairings.forEach((pairing) => {
      let [player1, player2] = [pairing[0], pairing[1]];
      // neither is a real player: skip
      if (!isDefined(player1) && !isDefined(player2)) {
        return;
      }

      // force human player to be player 1
      if (player2 === this.humanPlayer) {
        [player1, player2] = [player2, player1];
      }

      // if either are undefined, set them to random ghost players
      // Ghost players use another player's board and name,
      // but don't cause that player to take damage if they lose.
      // Players can't fight their own ghosts (or it's just a coinflip)
      const otherPlayers = this.players.filter(
        (player) => player !== player1 && player !== player2
      );
      const pair1 = {
        isReal: isDefined(player1),
        player: isDefined(player1) ? player1 : getRandomInArray(otherPlayers),
      };
      const pair2 = {
        isReal: isDefined(player2),
        player: isDefined(player2) ? player2 : getRandomInArray(otherPlayers),
      };

      if (pair1.player === this.humanPlayer) {
        // human player: show combat
        this.scene.launch(CombatScene.KEY, {
          player: pair1.player,
          enemy: pair2.player,
          state: this.state,
        } as CombatSceneData);
        this.scene
          .get(CombatScene.KEY)
          .events.once(
            CombatScene.Events.COMBAT_END,
            ({ winner }: CombatEndEvent) => {
              this.handleCombatResult(pair1.player, winner === 'player');
              // apply state to player 2 if they're a real player
              if (pair2.isReal) {
                this.handleCombatResult(pair2.player, winner === 'enemy');
              }
            }
          );
        this.scene
          .get(CombatScene.KEY)
          .events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.startDowntime();
          });
      } else {
        // AI players: after combat ends, determine a winner based on how good their board
        this.scene
          .get(CombatScene.KEY)
          .events.once(CombatScene.Events.COMBAT_END, () => {
            const won =
              calculateBoardStrength(pair1.player.model) >
              calculateBoardStrength(pair2.player.model);
            // apply to whichever players are real
            if (pair1.isReal) {
              this.handleCombatResult(pair1.player, won);
            }
            if (pair2.isReal) {
              this.handleCombatResult(pair2.player, !won);
            }
          });
      }
    });
  }

  handleCombatResult(player: PlayerObject, won: boolean) {
    player.synergies.forEach((synergy) => {
      synergyData[synergy.category].onRoundEnd?.({
        scene: this,
        board: player.mainboard,
        player,
        won,
        count: synergy.count,
      });
    });
    player.model.battleResult(won, this.state.stage);
  }

  startDowntime() {
    this.state.advanceRound();
    // show all the prep-only stuff
    this.currentVisiblePlayer.mainboard.forEach((col) =>
      col.forEach((pokemon) => pokemon?.setVisible(true))
    );
    this.boardLimitText.setVisible(
      this.currentVisiblePlayer === this.humanPlayer
    );
    this.input.enabled = true;
  }

  pressAt(coords: Coords) {
    if (this.held || this.state.phase !== 'prep') {
      return;
    }
    const pokemon = this.getOwnPokemonAt(coords);
    if (!pokemon) {
      return;
    }

    this.held = {
      pokemon,
      start: coords,
      offset: { x: pokemon.x - coords.x, y: pokemon.y - coords.y },
      dragging: false,
      handOffset: pokemon.getHeadOffset() + HAND_OVERLAP,
    };
    pokemon.toggleOutline().setLifted(true);
    this.grabHand
      .setPosition(pokemon.x, pokemon.y + this.held.handOffset)
      .setVisible(true);
    // Use window events to keep track of it if it gets dragged past the canvas
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.cancelDrag);
    window.addEventListener('blur', this.cancelDrag);
  }

  dragTo({ x, y }: Coords) {
    const { held } = this;
    // It can disappear while it's held, if it's used up in an evolution
    if (!held?.pokemon.active) {
      return;
    }
    if (!held.dragging) {
      if (Math.hypot(x - held.start.x, y - held.start.y) < DRAG_DISTANCE) {
        return;
      }
      held.dragging = true;
      held.pokemon.longPress = false;
      this.game.canvas.classList.add('dragging');
      this.state.setHeldPokemon(held.pokemon.name);
      this.game.events.emit(GameEvents.HIDE_POKEMON_CARD);
    }
    held.pokemon.setPosition(x + held.offset.x, y + held.offset.y);
    this.grabHand.setPosition(held.pokemon.x, held.pokemon.y + held.handOffset);
  }

  releaseAt(coords: Coords) {
    const { held } = this;
    this.cancelDrag();
    if (held?.dragging && held.pokemon.active) {
      this.movePokemon(held.pokemon, coords);
    }
  }

  /** Lets go of the held Pokemon and puts it back where it came from */
  cancelDrag = () => {
    const { held } = this;
    this.held = undefined;
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.cancelDrag);
    window.removeEventListener('blur', this.cancelDrag);
    this.game.canvas.classList.remove('dragging');
    this.state.setHeldPokemon(undefined);
    this.grabHand.setVisible(false);
    if (held?.pokemon.active) {
      held.pokemon.toggleOutline().setLifted(false);
      this.humanPlayer.resetPosition(held.pokemon);
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    this.dragTo(this.toCanvasCoords(event));
  };

  private onPointerUp = (event: PointerEvent) => {
    if (event.button === 0) {
      this.releaseAt(this.toCanvasCoords(event));
    }
  };

  private toCanvasCoords({ pageX, pageY }: PointerEvent): Coords {
    return {
      x: this.scale.transformX(pageX),
      y: this.scale.transformY(pageY),
    };
  }

  private getOwnPokemonAt(coords: Coords) {
    if (this.currentVisiblePlayer !== this.humanPlayer) {
      return undefined;
    }
    return this.humanPlayer.getPokemonAtLocation(
      getLocationForCoordinates(coords)
    );
  }

  /** Moves a Pokemon to a location if it can go there, or sells it if that's on the shop. */
  private movePokemon(pokemon: PokemonObject, coords: Coords) {
    if (isOverShop(coords)) {
      this.humanPlayer.sellPokemon(pokemon);
      return;
    }

    const newLocation = getLocationForCoordinates(coords);
    if (newLocation) {
      this.humanPlayer.movePokemon(pokemon, newLocation);
    }
  }

  /**
   * Randomise pairings and return a list of pairs [index, index]
   *
   * If there aren't enough players, some of them will be undefined
   */
  private matchmakePairings(): [
    PlayerObject | undefined,
    PlayerObject | undefined,
  ][] {
    // literally just shuffle it and return pairs
    // TODO: prevent the same players playing too often.
    const order = shuffle(this.players);

    return [
      [order[0], order[1]],
      [order[2], order[3]],
      [order[4], order[5]],
      [order[6], order[7]],
    ];
  }

  generateNeutralPlayer(round: NeutralRound): PlayerObject {
    const player = this.state.generateNeutralPlayer(round);
    return new PlayerObject(this, player);
  }
}
