import { describe, expect, it } from 'vitest';
import { CASimulator } from '../../src/core/CASimulator';
import { DefaultCARule } from '../../src/core/CARule';
import { VoxelState } from '../../src/core/VoxelState';

function referenceStep(data: Uint8Array, width: number, height: number, depth: number): Uint8Array {
  const next = new Uint8Array(data.length);
  const rule = new DefaultCARule();

  for (let z = 0; z < depth; z++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let aliveNeighbors = 0;
        let corruptedNeighbors = 0;

        for (let nz = Math.max(0, z - 1); nz <= Math.min(depth - 1, z + 1); nz++) {
          for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
            for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
              if (nx === x && ny === y && nz === z) continue;
              const state = data[nz * width * height + ny * width + nx] ?? VoxelState.Dead;
              if (state !== VoxelState.Dead && state !== VoxelState.Corrupted) aliveNeighbors++;
              if (state === VoxelState.Corrupted) corruptedNeighbors++;
            }
          }
        }

        const index = z * width * height + y * width + x;
        next[index] = rule.getNextState(data[index] as VoxelState, aliveNeighbors, corruptedNeighbors);
      }
    }
  }

  return next;
}

describe('CASimulator optimized full steps', () => {
  it('matches direct rule evaluation over generations on non-cubic grids with corruption', () => {
    const width = 5;
    const height = 4;
    const depth = 3;
    const simulator = new CASimulator(width, height, depth);
    simulator.fillPattern((x, y, z) => ((x * 13 + y * 7 + z * 5) % 5) as VoxelState);
    simulator.toggleDirtyTracking();

    let expected = Uint8Array.from(simulator.getGrid().getData());
    for (let generation = 0; generation < 4; generation++) {
      expected = referenceStep(expected, width, height, depth);
      simulator.step();
      expect(Array.from(simulator.getGrid().getData())).toEqual(Array.from(expected));
    }
  });
});