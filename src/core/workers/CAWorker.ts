import { CARule, DefaultCARule } from '../CARule';
import { VoxelGrid } from '../VoxelGrid';
import { VoxelState } from '../VoxelState';
import { NeighborCountCache3D } from '../NeighborCountCache3D';

/**
 * Message types for worker communication
 */
export enum WorkerMessageType {
  INIT = 'INIT',
  STEP = 'STEP',
  STEP_COMPLETE = 'STEP_COMPLETE',
  GET_GRID = 'GET_GRID',
  GRID_DATA = 'GRID_DATA',
  SET_RULE = 'SET_RULE',
}

/**
 * Worker message interface
 */
export interface WorkerMessage {
  type: WorkerMessageType;
  data?: any;
}

/**
 * CA Worker state
 */
class CAWorkerState {
  private grid: VoxelGrid | null = null;
  private nextGrid: VoxelGrid | null = null;
  private neighborCounts: NeighborCountCache3D | null = null;
  private rule: CARule = new DefaultCARule();
  private tick: number = 0;


  /**
   * Initialize worker with grid dimensions
   */
  public init(width: number, height: number, depth: number): void {
    this.grid = new VoxelGrid(width, height, depth);
    this.nextGrid = new VoxelGrid(width, height, depth);
    this.neighborCounts = new NeighborCountCache3D(width, height, depth);
    this.tick = 0;
  }

  /**
   * Set grid data from main thread
   */
  public setGridData(data: Uint8Array): void {
    if (!this.grid) {
      throw new Error('Worker not initialized');
    }
    this.grid.getData().set(data);
  }

  /**
   * Perform one CA simulation step
   * Optimized with raw array access and no per-voxel allocations
   */
  public step(): Uint8Array {
    if (!this.grid || !this.nextGrid || !this.neighborCounts) {
      throw new Error('Worker not initialized');
    }

    const width = this.grid.width;
    const height = this.grid.height;
    const depth = this.grid.depth;
    const currentData = this.grid.getData();
    const nextData = this.nextGrid.getData();
    const wh = width * height;
    this.neighborCounts.calculate(currentData);
    const aliveNeighbors = this.neighborCounts.aliveNeighbors;
    const corruptedNeighbors = this.neighborCounts.corruptedNeighbors;

    // Apply CA rules to each voxel
    for (let z = 0; z < depth; z++) {
      const zOff = z * wh;
      for (let y = 0; y < height; y++) {
        const yzOff = zOff + y * width;
        for (let x = 0; x < width; x++) {
          const idx = yzOff + x;
          const currentState = currentData[idx] as VoxelState;

          const newState = this.rule.getNextState(
            currentState,
            aliveNeighbors[idx] ?? 0,
            corruptedNeighbors[idx] ?? 0
          );
          
          nextData[idx] = newState;
        }
      }
    }

    // Swap grids (double buffering)
    const temp = this.grid;
    this.grid = this.nextGrid;
    this.nextGrid = temp;

    this.tick++;

    // Return a copy of the grid data (cannot transfer internal buffer easily without breaking future steps)
    // Using subarray and set to ensure we return a fresh buffer for transferring
    const resultData = new Uint8Array(this.grid.getData().length);
    resultData.set(this.grid.getData());
    return resultData;
  }


  /**
   * Get current grid data
   */
  public getGridData(): Uint8Array {
    if (!this.grid) {
      throw new Error('Worker not initialized');
    }
    const data = new Uint8Array(this.grid.getData().length);
    data.set(this.grid.getData());
    return data;
  }

  /**
   * Get current tick
   */
  public getTick(): number {
    return this.tick;
  }
}

// Worker global state
const workerState = new CAWorkerState();

/**
 * Handle messages from main thread
 */
self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { type, data } = event.data;

  try {
    switch (type) {
      case WorkerMessageType.INIT:
        workerState.init(data.width, data.height, data.depth);
        if (data.gridData) {
          workerState.setGridData(data.gridData);
        }
        self.postMessage({
          type: WorkerMessageType.INIT,
          data: { success: true },
        });
        break;

      case WorkerMessageType.STEP:
        const gridData = workerState.step();
        self.postMessage({
          type: WorkerMessageType.STEP_COMPLETE,
          data: {
            gridData,
            tick: workerState.getTick(),
          },
        }, { transfer: [gridData.buffer] }); // Transfer ownership for performance
        break;

      case WorkerMessageType.GET_GRID:
        const currentGridData = workerState.getGridData();
        self.postMessage({
          type: WorkerMessageType.GRID_DATA,
          data: {
            gridData: currentGridData,
            tick: workerState.getTick(),
          },
        }, { transfer: [currentGridData.buffer] });
        break;

      default:
        console.error('Unknown worker message type:', type);
    }
  } catch (error) {
    console.error('Worker error:', error);
    self.postMessage({
      type: 'ERROR',
      data: { error: error instanceof Error ? error.message : 'Unknown error' },
    });
  }
};

// Export for TypeScript (not used in worker context)
export {};