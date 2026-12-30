import { observer } from 'mobx-react-lite';
import type { GameState } from '../../../core/game-state';
import './PlayerList.css';

interface Props {
  state: GameState;
}

export const PlayerList = observer(function PlayerList({ state }: Props) {
  const players = [
    ...state.players.slice().sort((a, b) => b.hp - a.hp),
    ...state.eliminated,
  ];

  return (
    <ul className="player-list">
      {players.map((player) => {
        const dead = player.hp <= 0;
        const out = dead && player !== state.humanPlayer;
        const viewed = player === state.viewedPlayer;
        let icon = '';
        if (dead) {
          icon = '❌';
        } else if (player.takingTurn) {
          icon = '🗘';
        } else if (viewed) {
          icon = '👁️';
        }
        return (
          <li key={player.playerName}>
            <button
              type="button"
              className={[
                'player-list__row',
                viewed && 'player-list__row--viewed',
                out && 'player-list__row--out',
              ]
                .filter(Boolean)
                .join(' ')}
              // Swapping boards mid-fight would hide your own team
              disabled={state.mode.isPVE || out || state.phase === 'combat'}
              onClick={() => state.watch(player)}
            >
              <span className="player-list__icon">{icon}</span>
              <span className="player-list__name">{player.playerName}</span>
              <span className="player-list__hp">{player.hp}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
});
