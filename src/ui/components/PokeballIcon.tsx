import type { Pokemon } from '../../core/data/pokemon.model';
import './PokeballIcon.css';

export function PokeballIcon({ tier = 1 }: { tier?: Pokemon['tier'] }) {
  return (
    <img
      className="pokeball-icon"
      src={`assets/fx/pokeball-${tier}.png`}
      alt=""
    />
  );
}
