import type { NeutralRound } from '../../../core/game-mode';
import { getBaseTexture } from '../../../helpers';
import './NextCombat.css';

interface Props {
  round?: NeutralRound;
}

export function NextCombat({ round }: Props) {
  return (
    <div className="next-combat">
      <div className="bw-text">Next Combat</div>
      <div className="next-combat__name">{round?.name ?? 'Unknown'}</div>
      <ul className="next-combat__team">
        {round?.board.map((pokemon, index) => (
          <li
            key={index}
            className="next-combat__mini"
            style={{
              backgroundImage: `url(assets/pokemon/mini/${getBaseTexture(pokemon.name)}.png)`,
            }}
          />
        ))}
      </ul>
    </div>
  );
}
