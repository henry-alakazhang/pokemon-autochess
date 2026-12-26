import '../../phaser-global';
import { createRoot } from 'react-dom/client';
import { pokemonData, PokemonName } from '../../core/data/pokemon.model';
import { PokemonCard } from '../game/PokemonCard';
import '../styles/tokens.css';
import '../styles/typography.css';
import '../app.css';

const params = new URLSearchParams(location.search);
const names = (
  params.get('pokemon')?.split(',') ?? [
    'gengar',
    'skarmory',
    'blissey',
    'stonjourner',
  ]
).filter((name): name is PokemonName => name in pokemonData);

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gap: 24 }}>
    {([undefined, 'mixed', 'narrow', 'text'] as const).map((variant) => (
      <div
        key={variant ?? 'default'}
        style={{
          display: 'flex',
          gap: 24,
          flexWrap: 'wrap',
          alignItems: 'start',
        }}
      >
        {names.map((name) => (
          <PokemonCard
            key={name}
            pokemon={pokemonData[name]}
            variant={variant}
          />
        ))}
      </div>
    ))}
  </div>
);
