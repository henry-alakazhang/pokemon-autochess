import {
  describeItemStats,
  itemData,
  ItemName,
} from '../../../core/data/item.model';
import type { Move } from '../../../core/data/move.model';
import { getBonusStat } from '../../../core/data/pokemon.helpers';
import type { Pokemon } from '../../../core/data/pokemon.model';
import { getBaseTexture } from '../../../helpers';
import {
  getDamageReduction,
  getTurnDelay,
} from '../../../scenes/game/combat/combat.helpers';
import './PokemonCard.css';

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

interface Props {
  pokemon: Pokemon;
  item?: ItemName;
}

export function PokemonCard({ pokemon, item }: Props) {
  const bonusStat = getBonusStat(pokemon);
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
    {
      label: 'Attack',
      value: pokemon.attack,
      emphasis: bonusStat === 'attack',
    },
    {
      label: 'Defense',
      value: pokemon.defense,
      emphasis: bonusStat === 'defense',
      title: `${Math.round(getDamageReduction(pokemon.defense) * 100)}% damage reduction`,
    },
    {
      label: 'Sp. Atk',
      value: pokemon.specAttack,
      emphasis: bonusStat === 'specAttack',
    },
    {
      label: 'Sp. Def',
      value: pokemon.specDefense,
      emphasis: bonusStat === 'specDefense',
      title: `${Math.round(getDamageReduction(pokemon.specDefense) * 100)}% damage reduction`,
    },
    {
      label: 'Speed',
      value: pokemon.speed,
      emphasis: bonusStat === 'speed',
      title: `${(1000 / getTurnDelay(pokemon)).toFixed(2)} attacks per second`,
    },
  ];

  return (
    <div className="pokemon-card">
      <div className="pokemon-card__details">
        <div className="pokemon-card__name">
          {pokemon.displayName}
          <span
            className={`pokemon-card__tier pokemon-card__tier--stage-${pokemon.stage}`}
          >
            {Array.from({ length: pokemon.stage }, (_, i) => (
              <img key={i} src={`assets/fx/pokeball-${pokemon.tier}.png`} />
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
          {item && (
            <img
              className="pokemon-card__item"
              src={`assets/fx/items/${item}.png`}
              alt={itemData[item].displayName}
              title={`${itemData[item].displayName}\n${describeItemStats(item, pokemon.stage)}\n${itemData[item].description}`}
            />
          )}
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
