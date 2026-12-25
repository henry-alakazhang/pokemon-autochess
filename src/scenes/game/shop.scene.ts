import { PokemonName } from '../../core/pokemon.model';
import { Button } from '../../objects/button.object';
import { PlayerObject } from '../../objects/player.object';
import { PokemonForSaleObject } from '../../objects/pokemon-for-sale.object';
import { defaultStyle, titleStyle } from '../../objects/text.helpers';
import { Coords } from './combat/combat.helpers';
import { GameMode } from './game.helpers';

const CELL_WIDTH = 140;
const CELL_HEIGHT = 90;
const CELL_COUNT = 5;
const POKEMON_OFFSET = 10;

const BORDER_SIZE = 50;

export interface ShopSceneData {
  readonly gameMode: GameMode;
  readonly player: PlayerObject;
}

export class ShopScene extends Phaser.Scene {
  static readonly KEY = 'ShopScene';
  private centre: Coords = { x: 0, y: 0 };
  private pokemonForSale: (PokemonForSaleObject | undefined)[] =
    Array(CELL_COUNT);

  private gameMode: GameMode;
  private player: PlayerObject;

  private oddsTitle: Phaser.GameObjects.Text;
  private oddsTexts: Phaser.GameObjects.Text[];
  private oddsIcons: Phaser.GameObjects.Image[];

  private playerGoldText: Phaser.GameObjects.Text;
  private playerGoldIcon: Phaser.GameObjects.Image;

  constructor() {
    super({
      key: ShopScene.KEY,
    });
  }

  create(data: ShopSceneData): void {
    this.gameMode = data.gameMode;
    this.player = data.player;

    this.drawBase();
    this.reroll();

    const rerollButton = this.add.existing(
      new Button(this, this.centre.x, this.centre.y + 70, 'Reroll')
    );

    rerollButton.on(Button.Events.CLICK, () => {
      if (this.player.model.reroll()) {
        this.renderShop();
      }
    });

    this.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (event: Phaser.Input.Pointer) => {
        if (event.leftButtonDown()) {
          const i = this.getShopIndexForCoordinates({
            x: event.downX,
            y: event.downY,
          });
          if (i !== undefined) {
            if (this.pokemonForSale[i] === undefined) {
              console.log('No pokemon here');
              return;
            }

            this.buyPokemon(i);
          }
        }
      }
    );
  }

  setCentre(centre: Coords): void {
    this.centre = centre;
  }

  /**
   * Draws the shop without the pokemon
   */
  drawBase(): void {
    const width = CELL_WIDTH * CELL_COUNT;
    const height = CELL_HEIGHT + BORDER_SIZE * 2;
    // main area
    this.add.rectangle(this.centre.x, this.centre.y, width, height, 0x2f4858);
    // little trapezoidal chunk at the bottom for player gold
    this.add
      .polygon(
        this.centre.x,
        this.centre.y + height / 2,
        [
          { x: -50, y: 0 },
          { x: 50, y: 0 },
          { x: 40, y: 20 },
          { x: -40, y: 20 },
        ],
        0x2f4858
      )
      .setOrigin(0);

    this.add.grid(
      this.centre.x, // center x
      this.centre.y - POKEMON_OFFSET, // center y
      CELL_WIDTH * CELL_COUNT, // total width
      CELL_HEIGHT, // total height
      CELL_WIDTH, // cell width
      CELL_HEIGHT, // cell height
      0, // fill: none
      0, // fill alpha: transparent
      0xffaa00, // lines: yellow
      1 // line alpha: solid
    );

    const oddsX = this.centre.x - width / 2 + 80;
    const oddsY = this.centre.y - height / 2 + 10;

    this.oddsTitle = this.add.text(
      oddsX - 70,
      oddsY,
      'Shop odds:',
      defaultStyle
    );

    this.oddsTexts = [];
    this.oddsIcons = [];
    for (let i = 0; i <= 5; i++) {
      this.oddsTexts.push(this.add.text(oddsX + i * 60, oddsY, '', titleStyle));
      if (i > 0) {
        this.oddsIcons.push(
          this.add
            .image(oddsX + i * 60 - 20, oddsY, `pokeball-${i}`)
            .setOrigin(0)
        );
      }
    }

    this.playerGoldIcon = this.add
      .image(this.centre.x - 20, this.centre.y + height / 2 - 5, 'pokeball-1')
      .setOrigin(0);
    this.playerGoldText = this.add
      .text(
        this.centre.x,
        this.centre.y + height / 2 - 5,
        `${this.player.model.gold}`
      )
      .setOrigin(0);
  }

  update() {
    this.playerGoldText.setText(`${this.player.model.gold}`);

    // update this here; it gets called on round start anyway so it should always be up-to-date
    this.gameMode.levels[this.player.model.level].shopOdds.forEach(
      (rate, i) => {
        if (i > 0) {
          this.oddsTexts[i].setText(`${rate}%`);
        }
      }
    );
  }

  /**
   * Refreshes the shop with new pokemon.
   */
  reroll(): void {
    this.player.model.refreshShop();
    this.renderShop();
  }

  private renderShop() {
    this.pokemonForSale.forEach((pokemon) => pokemon?.destroy());
    // If in the DEBUG game mode, allow manual overrides from the console.
    const debugShop = (window as unknown as { DEBUG_FORCE_SHOP: PokemonName[] })
      .DEBUG_FORCE_SHOP;
    if (this.gameMode.name === 'debug' && debugShop) {
      this.player.model.currentShop = [...debugShop];
    }

    this.pokemonForSale = this.player.model.currentShop.map((pokemon, i) => {
      if (!pokemon) {
        return undefined;
      }
      const currCoords = this.getCoordinatesForShopIndex(i);
      return new PokemonForSaleObject(
        this,
        currCoords,
        pokemon,
        this.player.model
      );
    });
  }

  buyPokemon(index: number): boolean {
    const bought = this.player.buyPokemon(index);
    if (bought) {
      this.pokemonForSale[index]?.destroy();
      this.pokemonForSale[index] = undefined;
    }
    return bought;
  }

  /**
   * Returns the graphical x and y coordinates for a spot in the sideboard.
   */
  getCoordinatesForShopIndex(i: number): Coords {
    return {
      x: this.centre.x + CELL_WIDTH * (i - (CELL_COUNT - 1) / 2),
      y: this.centre.y - POKEMON_OFFSET,
    };
  }

  /**
   * Returns the sideboard index for a graphical coordinate,
   * or `undefined` if the point isn't within the sideboard
   */
  getShopIndexForCoordinates({ x, y }: Coords): number | undefined {
    // 35 = CELL_WIDTH / 2
    // ie. the distance to the top of the sideboard
    if (
      y < this.centre.y - POKEMON_OFFSET - 35 ||
      y > this.centre.y - POKEMON_OFFSET + 35
    ) {
      return undefined;
    }

    // (this.centre.x - CELL_WIDTH * CELL_COUNT / 2)
    // is the distance from start of grid to the left edge of the sideboard
    const index =
      (x - (this.centre.x - (CELL_WIDTH * CELL_COUNT) / 2)) / CELL_WIDTH;
    if (index < 0 || index >= CELL_COUNT) {
      return undefined;
    }
    return Math.floor(index);
  }
}
