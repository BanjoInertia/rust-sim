import { JsSwarm } from './jsSwarm'

type InMessage =
  | { type: 'init'; count: number; width: number; height: number; seed: number }
  | { type: 'addLightWell'; x: number; y: number }
  | { type: 'clearLightWells' }
  | { type: 'setRepelMode'; repel: boolean }

type OutMessage = {
  type: 'frame'
  positions: Float32Array
  velocities: Float32Array
  elapsed: number
}

const post = postMessage as (message: OutMessage, transfer?: Transferable[]) => void

let swarm: JsSwarm | null = null

addEventListener('message', (event: MessageEvent<InMessage>) => {
  const msg = event.data
  if (msg.type === 'init') {
    swarm = new JsSwarm(msg.count, msg.width, msg.height, msg.seed)
  } else if (msg.type === 'addLightWell') {
    swarm?.addLightWell(msg.x, msg.y)
  } else if (msg.type === 'clearLightWells') {
    swarm?.clearLightWells()
  } else if (msg.type === 'setRepelMode') {
    swarm?.setRepelMode(msg.repel)
  }
})

const TARGET_STEP_MS = 1000 / 60

function loop() {
  const start = performance.now()
  if (swarm) {
    swarm.step()
    const elapsed = performance.now() - start
    const positions = swarm.positions()
    const velocities = swarm.velocities()
    post({ type: 'frame', positions, velocities, elapsed }, [positions.buffer, velocities.buffer])
  }
  const took = performance.now() - start
  setTimeout(loop, Math.max(0, TARGET_STEP_MS - took))
}

loop()
