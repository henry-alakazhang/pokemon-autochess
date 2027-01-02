import { describe, expect, test } from '@jest/globals';
import { dragonRush } from './dragon-rush';

const tiles = (coords: { x: number; y: number }[]) =>
  coords.map(({ x, y }) => `${x},${y}`).sort();

describe('Dragon Rush', () => {
  test('hits 2 columns when dashing up from the left side', () => {
    const hit = dragonRush.getAOE({ x: 1, y: 0 }, { x: 1, y: 2 });
    expect(tiles(hit)).toEqual(['1,0', '1,1', '1,2', '2,0', '2,1', '2,2']);
  });

  test('stays on the board when dashing up the right edge', () => {
    const hit = dragonRush.getAOE({ x: 5, y: 0 }, { x: 5, y: 2 });
    expect(tiles(hit)).toEqual(['4,0', '4,1', '4,2', '5,0', '5,1', '5,2']);
  });
});
