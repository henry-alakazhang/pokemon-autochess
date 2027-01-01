import { makeAutoObservable, observable } from 'mobx';
import { getRandomInArray, shuffle } from '../helpers';
import type { GameMode, NeutralRound } from './game-mode';
import { Player } from './player';
import { buyablePokemon, pokemonData, PokemonName } from './data/pokemon.model';
import { ShopPool } from './shop-pool';
import { itemData, ItemName } from './data/item.model';

/** In debug mode, set `window.DEBUG_FORCE_SHOP` from the console to choose the shop contents */
function getDebugShop(mode: GameMode): PokemonName[] | undefined {
  if (mode.name !== 'debug' || typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as { DEBUG_FORCE_SHOP?: PokemonName[] })
    .DEBUG_FORCE_SHOP;
}

function getRandomNames(amount: number): string[] {
  const names = [
    'Red',
    'Leaf',
    'Blue',
    'Ethan',
    'Kris',
    'Lyra',
    'Silver',
    'May',
    'Brendan',
    'Wally',
    'Lucas',
    'Dawn',
    'Barry',
    'Hilbert',
    'Hilda',
    'Cheren',
    'Bianca',
    'Nate',
    'Rosa',
    'Hugh',
    'Calem',
    'Serena',
    'Elio',
    'Selene',
    'Hau',
    'Gladion',
    'Victor',
    'Gloria',
    'Hop',
    'Bede',
    'Marnie',
  ];

  return shuffle(names, amount).slice(0, amount);
}

export type GamePhase = 'prep' | 'combat' | 'finished';

// TODO: move the per-fight state (CombatStatus, the damage totals and their actions below)
// into a CombatState that the combat owns, once combat logic comes out of CombatScene.
// Then Phaser reads the timer and damage from it instead of pushing them in here.
export interface DamageEntry {
  /** The combat unit's id */
  readonly id: string;
  readonly name: PokemonName;
  readonly amount: number;
}

/** The fight the human player is watching */
export interface CombatStatus {
  opponentName: string;
  secondsLeft: number;
  /** Combat runs at double speed for the last 10 seconds */
  spedUp: boolean;
  /** Set when the fight is decided, while the board is still on screen */
  result?: 'player' | 'enemy' | 'draw';
}

const COMBAT_SECONDS = 60;

export class GameState {
  readonly pool: ShopPool;
  readonly humanPlayer: Player;
  players: Player[];
  /** Knocked-out players, last one out first */
  eliminated: Player[] = [];
  stageIndex = 0;
  round = 1;
  result: 'win' | 'loss' | undefined = undefined;
  /** Final position, set when the human player is knocked out */
  placement: number | undefined = undefined;
  /** The player whose board and stats are on screen */
  viewedPlayer: Player;
  /** The Pokemon being dragged */
  heldPokemon: PokemonName | undefined = undefined;
  /** Damage dealt by each of the human player's Pokemon in the current fight, or the last one once it ends */
  private damageDealt = new Map<string, DamageEntry>();
  combat: CombatStatus | undefined = undefined;
  private fighting = false;

  constructor(readonly mode: GameMode) {
    this.pool = new ShopPool(
      mode.levels.map((level) => level.shopOdds),
      buyablePokemon,
      pokemonData,
      mode.shopPool
    );
    this.humanPlayer = new Player('You', mode, this.pool);
    this.humanPlayer.addItem(
      getRandomInArray(Object.keys(itemData) as ItemName[])
    );
    this.players = [this.humanPlayer];
    if (!mode.isPVE) {
      for (const name of getRandomNames(7)) {
        this.players.push(new Player(name, mode, this.pool));
      }
    }
    this.viewedPlayer = this.humanPlayer;
    this.refreshShop();
    makeAutoObservable(this, {
      mode: false,
      pool: false,
      humanPlayer: false,
      players: observable.shallow,
      eliminated: observable.shallow,
      viewedPlayer: observable.ref,
    });
  }

  get stage() {
    return this.mode.stages[this.stageIndex];
  }

  get neutralRound() {
    return this.stage.neutralRounds?.[this.round];
  }

  get phase(): GamePhase {
    if (this.result) {
      return 'finished';
    }
    return this.fighting ? 'combat' : 'prep';
  }

  /** Everything that dealt damage, biggest first */
  get damageChart(): DamageEntry[] {
    return [...this.damageDealt.values()]
      .filter((entry) => entry.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }

  recordDamage(id: string, name: PokemonName, amount: number) {
    const dealt = this.damageDealt.get(id)?.amount ?? 0;
    this.damageDealt.set(id, { id, name, amount: dealt + amount });
  }

  watch(player: Player) {
    this.viewedPlayer = player;
  }

  setHeldPokemon(name: PokemonName | undefined) {
    this.heldPokemon = name;
  }

  rerollShop() {
    if (this.phase !== 'prep' || !this.humanPlayer.reroll()) {
      return;
    }
    this.applyDebugShop();
  }

  private refreshShop() {
    this.humanPlayer.refreshShop();
    this.applyDebugShop();
  }

  private applyDebugShop() {
    const debugShop = getDebugShop(this.mode);
    if (debugShop) {
      this.humanPlayer.currentShop = [...debugShop];
    }
  }

  beginCombat() {
    if (this.phase !== 'prep') {
      return;
    }
    this.viewedPlayer = this.humanPlayer;
    this.damageDealt.clear();
    this.fighting = true;
  }

  startFight(opponentName: string) {
    this.combat = {
      opponentName,
      secondsLeft: COMBAT_SECONDS,
      spedUp: false,
    };
  }

  setFightTime(secondsLeft: number) {
    if (this.combat) {
      this.combat.secondsLeft = secondsLeft;
    }
  }

  speedUpFight() {
    if (this.combat) {
      this.combat.spedUp = true;
    }
  }

  endFight(result: 'player' | 'enemy' | 'draw') {
    if (this.combat) {
      this.combat.result = result;
    }
  }

  advanceRound() {
    this.fighting = false;
    this.combat = undefined;
    if (this.result) {
      return;
    }
    this.eliminated = [
      ...this.players.filter((player) => player.hp <= 0),
      ...this.eliminated,
    ];
    this.players = this.players.filter((player) => player.hp > 0);
    if (!this.humanPlayer.hp) {
      this.result = 'loss';
      // Everyone still alive finished ahead. Players knocked out in the same round share a place.
      this.placement = this.players.length + 1;
      return;
    }
    const lastRound = this.round === this.stage.rounds;
    const lastStage = this.stageIndex === this.mode.stages.length - 1;
    if (
      (lastRound && lastStage) ||
      (!this.mode.isPVE && this.players.length === 1)
    ) {
      this.result = 'win';
      return;
    }

    if (lastRound) {
      this.stageIndex++;
      this.round = 1;
      const level = this.stage.autolevel;
      if (level !== undefined) {
        for (const player of this.players) {
          while (player.level < level) {
            player.levelUp();
          }
        }
      }
    } else {
      this.round++;
    }

    // Provide per-round EXP
    for (const player of this.players) {
      if (player.expRates) {
        player.gainExp(player.expRates.roundGain);
      }
    }

    this.refreshShop();
  }

  generateNeutralPlayer(round: NeutralRound) {
    const player = new Player(
      round.name,
      // FIXME: This limits the maximum size of a team for neutral rounds as well...
      this.mode,
      this.pool
    );

    round.board.forEach((pokemon) => {
      const purchase = player.addPokemon(pokemon.name);
      if (purchase) {
        player.movePokemon(purchase.added.id, {
          location: 'mainboard',
          coords: pokemon.location,
        });
      }
    });
    return player;
  }
}
