import { describe, expect, it } from 'vitest';
import { stepGameOfLife } from '../../src/game/Game2D';

function referenceStep(current: Uint8Array, width: number, height: number): Uint8Array {
  const next = new Uint8Array(current.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let alive = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = (x + dx + width) % width;
          const ny = (y + dy + height) % height;
          alive += current[ny * width + nx] ?? 0;
        }
      }

      const state = current[y * width + x];
      next[y * width + x] = state === 1
        ? (alive === 2 || alive === 3 ? 1 : 0)
        : (alive === 3 ? 1 : 0);
    }
  }
  return next;
}

describe('stepGameOfLife', () => {
  it('matches toroidal reference evolution over several generations and rectangular grids', () => {
    const width = 7;
    const height = 5;
    let expected = Uint8Array.from({ length: width * height }, (_, i) => (i * 13 + 7) % 5 < 2 ? 1 : 0);
    let actual = expected.slice();
    let output = new Uint8Array(actual.length);

    for (let generation = 0; generation < 5; generation++) {
      expected = referenceStep(expected, width, height);
      stepGameOfLife(actual, output, width, height);
      expect(Array.from(output)).toEqual(Array.from(expected));
      [actual, output] = [output, actual];
    }
  });

  it('counts wrapped neighbors repeatedly for one-cell-wide worlds', () => {
    for (const [width, height] of [[1, 1], [1, 3], [2, 1], [2, 2]] as const) {
      let expected = Uint8Array.from({ length: width * height }, (_, i) => i % 2);
      let actual = expected.slice();
      const output = new Uint8Array(actual.length);

      for (let generation = 0; generation < 3; generation++) {
        expected = referenceStep(expected, width, height);
        stepGameOfLife(actual, output, width, height);
        expect(Array.from(output)).toEqual(Array.from(expected));
        actual = output.slice();
      }
    }
  });
});