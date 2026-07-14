const PERCEPTION_RADIUS = 50
const SEPARATION_RADIUS = 20
export const MAX_SPEED = 3
const SEPARATION_WEIGHT = 0.05
const ALIGNMENT_WEIGHT = 0.02
const COHESION_WEIGHT = 0.001
const LIGHT_WELL_WEIGHT = 0.0015
const REPEL_RADIUS = 80
const REPEL_WEIGHT = 6.0
const MAX_LIGHT_WELLS = 3
const CELL_SIZE = PERCEPTION_RADIUS
const MAX_NEIGHBORS_CHECKED = 20

interface Boid {
  x: number
  y: number
  vx: number
  vy: number
}

function mulberry32(seed: number): () => number {
  let state = seed
  return function random() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class JsSwarm {
  private width: number
  private height: number
  private boids: Boid[]
  private lightWells: { x: number; y: number }[] = []
  private repelMode = false

  constructor(count: number, width: number, height: number, seed: number) {
    this.width = width
    this.height = height
    this.boids = []

    const random = mulberry32(seed)

    for (let i = 0; i < count; i++) {
      this.boids.push({
        x: random() * width,
        y: random() * height,
        vx: (random() - 0.5) * MAX_SPEED,
        vy: (random() - 0.5) * MAX_SPEED,
      })
    }
  }

  addLightWell(x: number, y: number): void {
    if (this.lightWells.length >= MAX_LIGHT_WELLS) {
      this.lightWells.shift()
    }
    this.lightWells.push({ x, y })
  }

  clearLightWells(): void {
    this.lightWells = []
  }

  setRepelMode(repel: boolean): void {
    this.repelMode = repel
  }

  step(): void {
    const grid = new Map<string, Boid[]>()
    for (const boid of this.boids) {
      const cellX = Math.floor(boid.x / CELL_SIZE)
      const cellY = Math.floor(boid.y / CELL_SIZE)
      const key = `${cellX},${cellY}`
      const cell = grid.get(key)
      if (cell) {
        cell.push(boid)
      } else {
        grid.set(key, [boid])
      }
    }

    this.boids = this.boids.map((boid) => {
      const cellX = Math.floor(boid.x / CELL_SIZE)
      const cellY = Math.floor(boid.y / CELL_SIZE)

      let sepX = 0
      let sepY = 0
      let alignX = 0
      let alignY = 0
      let cohX = 0
      let cohY = 0
      let neighbors = 0

      search: for (let cellDx = -1; cellDx <= 1; cellDx++) {
        for (let cellDy = -1; cellDy <= 1; cellDy++) {
          const cell = grid.get(`${cellX + cellDx},${cellY + cellDy}`)
          if (!cell) continue

          for (const other of cell) {
            if (other === boid) continue

            const dx = other.x - boid.x
            const dy = other.y - boid.y
            const distSq = dx * dx + dy * dy

            if (distSq > 0 && distSq < PERCEPTION_RADIUS * PERCEPTION_RADIUS) {
              neighbors++
              alignX += other.vx
              alignY += other.vy
              cohX += other.x
              cohY += other.y

              if (distSq < SEPARATION_RADIUS * SEPARATION_RADIUS) {
                sepX -= dx / distSq
                sepY -= dy / distSq
              }

              if (neighbors >= MAX_NEIGHBORS_CHECKED) {
                break search
              }
            }
          }
        }
      }

      let vx = boid.vx
      let vy = boid.vy

      if (neighbors > 0) {
        alignX /= neighbors
        alignY /= neighbors
        const cohTargetX = cohX / neighbors - boid.x
        const cohTargetY = cohY / neighbors - boid.y

        vx += sepX * SEPARATION_WEIGHT + alignX * ALIGNMENT_WEIGHT + cohTargetX * COHESION_WEIGHT
        vy += sepY * SEPARATION_WEIGHT + alignY * ALIGNMENT_WEIGHT + cohTargetY * COHESION_WEIGHT
      }

      for (const well of this.lightWells) {
        if (this.repelMode) {
          const dx = boid.x - well.x
          const dy = boid.y - well.y
          const distSq = dx * dx + dy * dy
          if (distSq > 0 && distSq < REPEL_RADIUS * REPEL_RADIUS) {
            vx += (dx / distSq) * REPEL_WEIGHT
            vy += (dy / distSq) * REPEL_WEIGHT
          }
        } else {
          vx += (well.x - boid.x) * LIGHT_WELL_WEIGHT
          vy += (well.y - boid.y) * LIGHT_WELL_WEIGHT
        }
      }

      const speed = Math.sqrt(vx * vx + vy * vy)
      if (speed > MAX_SPEED) {
        vx = (vx / speed) * MAX_SPEED
        vy = (vy / speed) * MAX_SPEED
      }

      let newX = boid.x + vx
      let newY = boid.y + vy

      if (newX < 0) newX += this.width
      else if (newX > this.width) newX -= this.width

      if (newY < 0) newY += this.height
      else if (newY > this.height) newY -= this.height

      return { x: newX, y: newY, vx, vy }
    })
  }

  positions(): Float32Array {
    const arr = new Float32Array(this.boids.length * 2)
    for (let i = 0; i < this.boids.length; i++) {
      arr[i * 2] = this.boids[i].x
      arr[i * 2 + 1] = this.boids[i].y
    }
    return arr
  }

  velocities(): Float32Array {
    const arr = new Float32Array(this.boids.length * 2)
    for (let i = 0; i < this.boids.length; i++) {
      arr[i * 2] = this.boids[i].vx
      arr[i * 2 + 1] = this.boids[i].vy
    }
    return arr
  }

  count(): number {
    return this.boids.length
  }
}
