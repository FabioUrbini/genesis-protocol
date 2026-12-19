import { describe, expect, it } from 'vitest';
import { NeighborCountCache3D } from '../../src/core/NeighborCountCache3D';
import { VoxelState } from '../../src/core/VoxelState';

function referenceCounts(data: Uint8Array, width: number, height: number, depth: number, x: number, y: number, z: number) {
  let aliveNeighbors = 0;
  let corruptedNeighbors = 0;

  for (let nz = Math.max(0, z - 1); nz <= Math.min(depth - 1, z + 1); nz++) {
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        if (nx === x && ny === y && nz === z) continue;
        const state = data[nz * width * height + ny * width + nx];
        if (state !== VoxelState.Dead && state !== VoxelState.Corrupted) aliveNeighbors++;
        if (state === VoxelState.Corrupted) corruptedNeighbors++;
      }
    }
  }

  return [aliveNeighbors, corruptedNeighbors];
}

describe('NeighborCountCache3D', () => {
  it('matches bounded-neighborhood counts for every cell in non-cubic grids', () => {
    const width = 4;
    const height = 3;
    const depth = 2;
    const data = Uint8Array.from({ length: width * height * depth }, (_, i) => i % 5);
    const counts = new NeighborCountCache3D(width, height, depth);

    counts.calculate(data);

    for (let z = 0; z < depth; z++) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = z * width * height + y * width + x;
          expect([counts.aliveNeighbors[index], counts.corruptedNeighbors[index]])
            .toEqual(referenceCounts(data, width, height, depth, x, y, z));
        }
      }
    }
  });

  it('can reuse buffers across generations without retaining stale counts', () => {
    const counts = new NeighborCountCache3D(1, 2, 1);
    const data = Uint8Array.from([VoxelState.Alive, VoxelState.Corrupted]);

    counts.calculate(data);
    expect(Array.from(counts.aliveNeighbors)).toEqual([0, 1]);
    expect(Array.from(counts.corruptedNeighbors)).toEqual([1, 0]);

    const aliveBuffer = counts.aliveNeighbors.buffer;
    const corruptedBuffer = counts.corruptedNeighbors.buffer;
    data.fill(VoxelState.Dead);
    counts.calculate(data);
    expect(counts.aliveNeighbors.buffer).toBe(aliveBuffer);
    expect(counts.corruptedNeighbors.buffer).toBe(corruptedBuffer);
    expect(Array.from(counts.aliveNeighbors)).toEqual([0, 0]);
    expect(Array.from(counts.corruptedNeighbors)).toEqual([0, 0]);
  });
});