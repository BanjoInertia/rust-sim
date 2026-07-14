import init, { Swarm, type InitOutput } from '../wasm/rust_sim'

let wasmModule: InitOutput | null = null

export class WasmSwarm {
  private swarm: Swarm
  private memory: WebAssembly.Memory

  constructor(swarm: Swarm, memory: WebAssembly.Memory) {
    this.swarm = swarm
    this.memory = memory
  }

  step(): void {
    this.swarm.step()
  }

  positionsView(): Float32Array {
    return new Float32Array(this.memory.buffer, this.swarm.positions_ptr(), this.swarm.count() * 2)
  }

  velocitiesView(): Float32Array {
    return new Float32Array(this.memory.buffer, this.swarm.velocities_ptr(), this.swarm.count() * 2)
  }

  count(): number {
    return this.swarm.count()
  }

  addLightWell(x: number, y: number): void {
    this.swarm.add_light_well(x, y)
  }

  clearLightWells(): void {
    this.swarm.clear_light_wells()
  }

  setRepelMode(repel: boolean): void {
    this.swarm.set_repel_mode(repel)
  }

  free(): void {
    this.swarm.free()
  }
}

export async function createWasmSwarm(count: number, width: number, height: number, seed: number): Promise<WasmSwarm> {
  if (!wasmModule) {
    wasmModule = await init()
  }
  const swarm = new Swarm(count, width, height, seed)
  return new WasmSwarm(swarm, wasmModule.memory)
}
