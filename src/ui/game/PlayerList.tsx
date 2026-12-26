import { observer } from 'mobx-react-lite';
import type { GameState } from '../../core/game-state';
import './player-list.css';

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
              <span className="player-list__icon">
                {player.takingTurn ? '🗘' : viewed && '👁️'}
              </span>
              <span className="player-list__name">
                {player.playerName} - {player.hp}
              </span>
              {dead && <span className="player-list__icon">❌</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
});
