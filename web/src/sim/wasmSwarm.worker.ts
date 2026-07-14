import { createWasmSwarm, type WasmSwarm } from './wasmSim'

type InMessage =
  | { type: 'init'; count: number; width: number; height: number; seed: number }
  | { type: 'addLightWell'; x: number; y: number }
  | { type: 'clearLightWells' }
  | { type: 'setRepelMode'; repel: boolean }
  | { type: 'release'; positions: Float32Array; velocities: Float32Array }

type OutMessage = {
  type: 'frame'
  positions: Float32Array
  velocities: Float32Array
  elapsed: number
}

const post = postMessage as (message: OutMessage, transfer?: Transferable[]) => void

let swarm: WasmSwarm | null = null
let pendingRepelMode = false

const bufferPool: { positions: Float32Array; velocities: Float32Array }[] = []

addEventListener('message', (event: MessageEvent<InMessage>) => {
  const msg = event.data
  if (msg.type === 'init') {
    createWasmSwarm(msg.count, msg.width, msg.height, msg.seed).then((created) => {
      swarm = created
      swarm.setRepelMode(pendingRepelMode)
    })
  } else if (msg.type === 'addLightWell') {
    swarm?.addLightWell(msg.x, msg.y)
  } else if (msg.type === 'clearLightWells') {
    swarm?.clearLightWells()
  } else if (msg.type === 'setRepelMode') {
    pendingRepelMode = msg.repel
    swarm?.setRepelMode(msg.repel)
  } else if (msg.type === 'release') {
    bufferPool.push({ positions: msg.positions, velocities: msg.velocities })
  }
})

const TARGET_STEP_MS = 1000 / 60

function loop() {
  const start = performance.now()
  if (swarm) {
    swarm.step()
    const elapsed = performance.now() - start
    const length = swarm.count() * 2

    const reused = bufferPool.pop()
    const positions = reused && reused.positions.length === length ? reused.positions : new Float32Array(length)
    const velocities = reused && reused.velocities.length === length ? reused.velocities : new Float32Array(length)

    positions.set(swarm.positionsView())
    velocities.set(swarm.velocitiesView())

    post({ type: 'frame', positions, velocities, elapsed }, [positions.buffer, velocities.buffer])
  }
  const took = performance.now() - start
  setTimeout(loop, Math.max(0, TARGET_STEP_MS - took))
}

loop()
