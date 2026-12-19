import { VoxelState } from './VoxelState';

/**
 * Reusable Moore-neighborhood counts for full 3D grid updates.
 */
export class NeighborCountCache3D {
  public readonly aliveNeighbors: Uint8Array;
  public readonly corruptedNeighbors: Uint8Array;

  private readonly width: number;
  private readonly height: number;
  private readonly depth: number;
  private readonly planeSize: number;
  private readonly columnAlive: Uint8Array;
  private readonly columnCorrupted: Uint8Array;

  constructor(width: number, height: number, depth: number) {
    this.width = width;
    this.height = height;
    this.depth = depth;
    this.planeSize = width * height;
    const size = this.planeSize * depth;
    this.aliveNeighbors = new Uint8Array(size);
    this.corruptedNeighbors = new Uint8Array(size);
    this.columnAlive = new Uint8Array(this.planeSize);
    this.columnCorrupted = new Uint8Array(this.planeSize);
  }

  public calculate(data: Uint8Array): void {
    const { width, height, depth, planeSize } = this;

    for (let z = 0; z < depth; z++) {
      const currentOffset = z * planeSize;
      const previousOffset = z > 0 ? currentOffset - planeSize : -1;
      const nextOffset = z < depth - 1 ? currentOffset + planeSize : -1;

      for (let y = 0; y < height; y++) {
        const rowOffset = y * width;
        for (let x = 0; x < width; x++) {
          const index = rowOffset + x;
          let alive = 0;
          let corrupted = 0;

          if (previousOffset >= 0) {
            const state = data[previousOffset + index] ?? VoxelState.Dead;
            if (state !== VoxelState.Dead && state !== VoxelState.Corrupted) alive++;
            if (state === VoxelState.Corrupted) corrupted++;
          }

          const currentState = data[currentOffset + index] ?? VoxelState.Dead;
          if (currentState !== VoxelState.Dead && currentState !== VoxelState.Corrupted) alive++;
          if (currentState === VoxelState.Corrupted) corrupted++;

          if (nextOffset >= 0) {
            const state = data[nextOffset + index] ?? VoxelState.Dead;
            if (state !== VoxelState.Dead && state !== VoxelState.Corrupted) alive++;
            if (state === VoxelState.Corrupted) corrupted++;
          }

          this.columnAlive[index] = alive;
          this.columnCorrupted[index] = corrupted;
        }
      }

      for (let y = 0; y < height; y++) {
        const minY = y > 0 ? y - 1 : y;
        const maxY = y < height - 1 ? y + 1 : y;
        for (let x = 0; x < width; x++) {
          const minX = x > 0 ? x - 1 : x;
          const maxX = x < width - 1 ? x + 1 : x;
          let alive = 0;
          let corrupted = 0;

          for (let ny = minY; ny <= maxY; ny++) {
            const rowOffset = ny * width;
            for (let nx = minX; nx <= maxX; nx++) {
              const columnIndex = rowOffset + nx;
              alive += this.columnAlive[columnIndex] ?? 0;
              corrupted += this.columnCorrupted[columnIndex] ?? 0;
            }
          }

          const index = currentOffset + y * width + x;
          const currentState = data[index] ?? VoxelState.Dead;
          if (currentState !== VoxelState.Dead && currentState !== VoxelState.Corrupted) alive--;
          if (currentState === VoxelState.Corrupted) corrupted--;
          this.aliveNeighbors[index] = alive;
          this.corruptedNeighbors[index] = corrupted;
        }
      }
    }
  }
}