import type { Move } from '../../core/data/move.model';
import type { Pokemon } from '../../core/data/pokemon.model';
import { getBaseTexture } from '../../helpers';
import {
  getDamageReduction,
  getTurnDelay,
} from '../../scenes/game/combat/combat.helpers';
import './pokemon-card.css';

function getMoveType(move?: Move): 'physical' | 'special' | 'other' {
  if (move?.type === 'active') {
    if (move.defenseStat === 'defense') {
      return 'physical';
    }
    if (move.defenseStat === 'specDefense') {
      return 'special';
    }
  }
  return 'other';
}

const BALL_SIZE = 15;
/** Ball positions in the name row, back to front: single, one behind the other, triforce */
const STAGE_BALLS = {
  1: [[0, 6]],
  2: [
    [6, 4],
    [0, 8],
  ],
  3: [
    [5, 4],
    [0, 11],
    [11, 11],
  ],
} as const;

interface Props {
  pokemon: Pokemon;
}

export function PokemonCard({ pokemon }: Props) {
  const isWall = pokemon.categories.includes('wall');
  const stats: {
    label: string;
    value: string | number;
    emphasis?: boolean;
    title?: string;
  }[] = [
    { label: 'Max HP', value: pokemon.maxHP },
    {
      label: 'PP',
      value:
        pokemon.move?.type === 'active'
          ? `${pokemon.move.startingPP}/${pokemon.move.cost}`
          : '-',
    },
    { label: 'Attack', value: pokemon.attack },
    {
      label: 'Defense',
      value: pokemon.defense,
      emphasis: isWall && pokemon.defense > pokemon.specDefense,
      title: `${Math.round(getDamageReduction(pokemon.defense) * 100)}% damage reduction`,
    },
    { label: 'Sp. Atk', value: pokemon.specAttack },
    {
      label: 'Sp. Def',
      value: pokemon.specDefense,
      emphasis: isWall && pokemon.specDefense > pokemon.defense,
      title: `${Math.round(getDamageReduction(pokemon.specDefense) * 100)}% damage reduction`,
    },
    {
      label: 'Speed',
      value: pokemon.speed,
      title: `${(1000 / getTurnDelay(pokemon)).toFixed(2)} attacks per second`,
    },
  ];

  return (
    <div className="pokemon-card">
      <div className="pokemon-card__details">
        <div className="pokemon-card__name">
          {pokemon.displayName}
          <span
            className="pokemon-card__tier"
            style={{
              width:
                Math.max(...STAGE_BALLS[pokemon.stage].map(([left]) => left)) +
                BALL_SIZE,
            }}
          >
            {STAGE_BALLS[pokemon.stage].map(([left, top]) => (
              <img
                key={`${left},${top}`}
                src={`assets/fx/pokeball-${pokemon.tier}.png`}
                style={{ left, top }}
              />
            ))}
          </span>
        </div>
        <img
          className="pokemon-card__sprite"
          src={`assets/pokemon/front/${getBaseTexture(pokemon.name)}.png`}
          width={96}
          height={96}
        />
        <div className="pokemon-card__types">
          {pokemon.categories.map((category) => (
            <img key={category} src={`assets/fx/types/${category}.png`} />
          ))}
        </div>
        <div
          className="pokemon-card__attack"
          title={`Basic attack uses ${pokemon.basicAttack.stat} stat and has range ${pokemon.basicAttack.range}`}
        >
          <img
            className="pokemon-card__icon"
            src={`assets/fx/${pokemon.basicAttack.stat === 'attack' ? 'damage-physical' : 'damage-special'}.png`}
          />
          {pokemon.basicAttack.range}
        </div>
      </div>
      <div className="pokemon-card__stats">
        <table>
          <tbody>
            {stats.map(({ label, value, emphasis, title }) => (
              <tr key={label} title={title}>
                <td
                  className={
                    emphasis
                      ? 'pokemon-card__stat-label pokemon-card__stat-label--emphasis'
                      : 'pokemon-card__stat-label'
                  }
                >
                  {label}
                </td>
                <td className="pokemon-card__stat-value">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pokemon-card__move-title">
        {pokemon.move?.displayName}
        <img
          className="pokemon-card__icon"
          src={`assets/fx/damage-${getMoveType(pokemon.move)}.png`}
        />
      </div>
      <div
        className="pokemon-card__move-details"
        dangerouslySetInnerHTML={{
          __html:
            pokemon.move?.description.replace(
              /{{user}}/g,
              pokemon.displayName
            ) ?? '',
        }}
      />
    </div>
  );
}
