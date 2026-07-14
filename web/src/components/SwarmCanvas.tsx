import { useEffect, useRef, useState } from 'react'
import { MAX_SPEED } from '../sim/jsSwarm'
import PerfPanel, { type PerfSample } from './PerfPanel/PerfPanel'
import DensitySlider from './Controls/DensitySlider'
import './SwarmCanvas.css'

const SPIKE_RATIO = 2.5
const MIN_SPIKE_MS = 4
const ABSOLUTE_SPIKE_MS = 12
const ROLLING_WINDOW = 30
const MAX_SAMPLES = 200
const GLITCH_DURATION_MS = 260
const RESIZE_DEBOUNCE_MS = 150
const MAX_LIGHT_WELLS = 3

interface Props {
  count: number
  densityMin: number
  densityMax: number
  densityStep: number
  onDensityChange: (count: number) => void
}

interface Dimensions {
  width: number
  height: number
}

interface SimWorkerHandle {
  addLightWell(x: number, y: number): void
  clearLightWells(): void
  setRepelMode(repel: boolean): void
  terminate(): void
}

function speedToColor(speed: number, hue: number): string {
  const t = Math.min(speed / MAX_SPEED, 1)
  const lightness = 50 + t * 40
  return `hsl(${hue}, 100%, ${lightness}%)`
}

function SwarmCanvas({ count, densityMin, densityMax, densityStep, onDensityChange }: Props) {
  const rowRef = useRef<HTMLDivElement>(null)
  const canvasARef = useRef<HTMLCanvasElement>(null)
  const canvasBRef = useRef<HTMLCanvasElement>(null)
  const wasmWorkerRef = useRef<SimWorkerHandle | null>(null)
  const jsWorkerRef = useRef<SimWorkerHandle | null>(null)
  const lightWellsRef = useRef<{ x: number; y: number }[]>([])
  const repelModeRef = useRef(false)
  const [samples, setSamples] = useState<PerfSample[]>([])
  const [wasmMs, setWasmMs] = useState(0)
  const [jsMs, setJsMs] = useState(0)
  const [dimensions, setDimensions] = useState<Dimensions | null>(null)
  const [gcPauseCount, setGcPauseCount] = useState(0)
  const [slowdownFactor, setSlowdownFactor] = useState(1)
  const [worstSpikeMs, setWorstSpikeMs] = useState(0)
  const [repelMode, setRepelMode] = useState(false)
  const [wellCount, setWellCount] = useState(0)

  useEffect(() => {
    const el = rowRef.current
    if (!el) return

    let debounce: ReturnType<typeof setTimeout>
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      clearTimeout(debounce)
      debounce = setTimeout(() => {
        const tankWidth = Math.floor((width - 16) / 2)
        setDimensions({ width: tankWidth, height: Math.floor(height) })
      }, RESIZE_DEBOUNCE_MS)
    })
    observer.observe(el)

    return () => {
      clearTimeout(debounce)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    lightWellsRef.current = []
    setWellCount(0)
  }, [count, dimensions])

  useEffect(() => {
    repelModeRef.current = repelMode
    wasmWorkerRef.current?.setRepelMode(repelMode)
    jsWorkerRef.current?.setRepelMode(repelMode)
  }, [repelMode])

  useEffect(() => {
    if (!dimensions || dimensions.width < 20 || dimensions.height < 20) return

    const { width, height } = dimensions
    const dpr = window.devicePixelRatio || 1

    let frameId: number
    let lastChartUpdate = performance.now()
    let glitchUntil = 0
    let nextSampleTime = 0
    let spikeCount = 0
    let worstSpike = 0
    let wasmSum = 0
    let wasmCount = 0
    let jsSum = 0
    let jsCount = 0

    const jsFrameHistory: number[] = []
    const sampleBuffer: PerfSample[] = []

    let wasmPositions = new Float32Array(0)
    let wasmVelocities = new Float32Array(0)
    let wasmElapsedLatest = 0

    let jsPositions = new Float32Array(0)
    let jsVelocities = new Float32Array(0)
    let jsElapsedLatest = 0
    let peakJsElapsedSinceSample = 0
    let spikeSinceSample = false

    const canvasA = canvasARef.current!
    const canvasB = canvasBRef.current!
    for (const c of [canvasA, canvasB]) {
      c.width = Math.round(width * dpr)
      c.height = Math.round(height * dpr)
    }
    const ctxA = canvasA.getContext('2d')!
    const ctxB = canvasB.getContext('2d')!
    ctxA.scale(dpr, dpr)
    ctxB.scale(dpr, dpr)
    ctxA.fillStyle = '#020602'
    ctxA.fillRect(0, 0, width, height)
    ctxB.fillStyle = '#020602'
    ctxB.fillRect(0, 0, width, height)

    const seed = Math.floor(Math.random() * 0xffffffff)

    const wasmWorker = new Worker(new URL('../sim/wasmSwarm.worker.ts', import.meta.url), { type: 'module' })
    wasmWorker.onmessage = (e: MessageEvent) => {
      const { positions, velocities, elapsed } = e.data

      if (wasmPositions.length > 0) {
        wasmWorker.postMessage(
          { type: 'release', positions: wasmPositions, velocities: wasmVelocities },
          [wasmPositions.buffer, wasmVelocities.buffer],
        )
      }

      wasmPositions = positions
      wasmVelocities = velocities
      wasmElapsedLatest = elapsed
      wasmSum += elapsed
      wasmCount += 1
    }
    wasmWorker.onerror = (e) => console.error('wasmSwarm worker error:', e.message)
    wasmWorker.postMessage({ type: 'init', count, width, height, seed })
    wasmWorker.postMessage({ type: 'setRepelMode', repel: repelModeRef.current })

    wasmWorkerRef.current = {
      addLightWell: (x, y) => wasmWorker.postMessage({ type: 'addLightWell', x, y }),
      clearLightWells: () => wasmWorker.postMessage({ type: 'clearLightWells' }),
      setRepelMode: (repel) => wasmWorker.postMessage({ type: 'setRepelMode', repel }),
      terminate: () => wasmWorker.terminate(),
    }

    const jsWorker = new Worker(new URL('../sim/jsSwarm.worker.ts', import.meta.url), { type: 'module' })
    jsWorker.onmessage = (e: MessageEvent) => {
      const { positions, velocities, elapsed } = e.data
      jsPositions = positions
      jsVelocities = velocities
      jsElapsedLatest = elapsed

      const rollingAvg =
        jsFrameHistory.length > 0 ? jsFrameHistory.reduce((a, b) => a + b, 0) / jsFrameHistory.length : elapsed
      const isSpike =
        elapsed > MIN_SPIKE_MS &&
        ((jsFrameHistory.length >= ROLLING_WINDOW && elapsed > rollingAvg * SPIKE_RATIO) ||
          elapsed > ABSOLUTE_SPIKE_MS)

      jsFrameHistory.push(elapsed)
      if (jsFrameHistory.length > ROLLING_WINDOW) jsFrameHistory.shift()

      if (elapsed > peakJsElapsedSinceSample) peakJsElapsedSinceSample = elapsed
      if (isSpike) spikeSinceSample = true

      const now = performance.now()
      if (isSpike && now >= glitchUntil) spikeCount += 1
      if (isSpike) glitchUntil = now + GLITCH_DURATION_MS

      jsSum += elapsed
      jsCount += 1
      if (elapsed > worstSpike) worstSpike = elapsed
    }
    jsWorker.onerror = (e) => console.error('jsSwarm worker error:', e.message)
    jsWorker.postMessage({ type: 'init', count, width, height, seed })
    jsWorker.postMessage({ type: 'setRepelMode', repel: repelModeRef.current })

    jsWorkerRef.current = {
      addLightWell: (x, y) => jsWorker.postMessage({ type: 'addLightWell', x, y }),
      clearLightWells: () => jsWorker.postMessage({ type: 'clearLightWells' }),
      setRepelMode: (repel) => jsWorker.postMessage({ type: 'setRepelMode', repel }),
      terminate: () => jsWorker.terminate(),
    }

    const drawColony = (ctx: CanvasRenderingContext2D, positions: Float32Array, velocities: Float32Array, hue: number) => {
      for (let i = 0; i < positions.length; i += 2) {
        const speed = Math.hypot(velocities[i], velocities[i + 1])
        const color = speedToColor(speed, hue)
        const x = positions[i]
        const y = positions[i + 1]

        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x, y, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const drawLightWells = (ctx: CanvasRenderingContext2D, glowColor: string) => {
      for (const well of lightWellsRef.current) {
        const gradient = ctx.createRadialGradient(well.x, well.y, 0, well.x, well.y, 40)
        gradient.addColorStop(0, glowColor)
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(well.x, well.y, 40, 0, Math.PI * 2)
        ctx.fill()

        if (repelModeRef.current) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.beginPath()
          ctx.arc(well.x, well.y, 14, 0, Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
    }

    const drawGlitch = () => {
      ctxB.fillStyle = 'rgba(255, 59, 59, 0.16)'
      ctxB.fillRect(0, 0, width, height)

      for (let i = 0; i < 3; i++) {
        const y = Math.random() * height
        const h = 3 + Math.random() * 8
        ctxB.fillStyle = `rgba(255, 255, 255, ${0.1 + Math.random() * 0.15})`
        ctxB.fillRect(0, y, width, h)
      }

      ctxB.font = '700 12px "JetBrains Mono", monospace'
      ctxB.fillStyle = 'rgba(255, 90, 90, 0.9)'
      ctxB.fillText('⚠ GC PAUSE', 10, 20)
    }

    const render = () => {
      const now = performance.now()

      ctxA.fillStyle = 'rgba(2, 6, 2, 0.18)'
      ctxA.fillRect(0, 0, width, height)
      ctxB.fillStyle = 'rgba(2, 6, 2, 0.18)'
      ctxB.fillRect(0, 0, width, height)

      drawLightWells(ctxA, 'rgba(186, 255, 206, 0.35)')
      drawLightWells(ctxB, 'rgba(255, 200, 140, 0.35)')
      drawColony(ctxA, wasmPositions, wasmVelocities, 145)
      drawColony(ctxB, jsPositions, jsVelocities, 35)

      if (now < glitchUntil) {
        drawGlitch()
      }

      if (now >= nextSampleTime) {
        sampleBuffer.push({
          time: now,
          wasmMs: wasmElapsedLatest,
          jsMs: peakJsElapsedSinceSample || jsElapsedLatest,
          jsSpike: spikeSinceSample,
        })
        peakJsElapsedSinceSample = 0
        spikeSinceSample = false
        if (sampleBuffer.length > MAX_SAMPLES) sampleBuffer.shift()
        nextSampleTime = now + 50
      }

      if (now - lastChartUpdate >= 200) {
        setSamples([...sampleBuffer])
        setWasmMs(wasmElapsedLatest)
        setJsMs(jsElapsedLatest)
        setGcPauseCount(spikeCount)
        setSlowdownFactor(wasmCount > 0 && wasmSum > 0 ? jsSum / jsCount / (wasmSum / wasmCount) : 1)
        setWorstSpikeMs(worstSpike)
        lastChartUpdate = now
      }

      frameId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(frameId)
      wasmWorkerRef.current?.terminate()
      wasmWorkerRef.current = null
      jsWorkerRef.current?.terminate()
      jsWorkerRef.current = null
    }
  }, [count, dimensions])

  const addLightWellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const wells = lightWellsRef.current
    if (wells.length >= MAX_LIGHT_WELLS) wells.shift()
    wells.push({ x, y })
    setWellCount(wells.length)

    wasmWorkerRef.current?.addLightWell(x, y)
    jsWorkerRef.current?.addLightWell(x, y)
  }

  const clearLightWells = () => {
    lightWellsRef.current = []
    setWellCount(0)
    wasmWorkerRef.current?.clearLightWells()
    jsWorkerRef.current?.clearLightWells()
  }

  return (
    <div className="swarm-card">
      <div className="well-controls">
        <div className="mode-toggle">
          <button className={repelMode ? '' : 'active'} onClick={() => setRepelMode(false)}>
            Atrair
          </button>
          <button className={repelMode ? 'active' : ''} onClick={() => setRepelMode(true)}>
            Repelir
          </button>
        </div>
        <span className="well-count">
          Pontos: {wellCount}/{MAX_LIGHT_WELLS}
        </span>
        <button className="clear-wells-button" onClick={clearLightWells}>
          Limpar pontos
        </button>
      </div>

      <div className="tanks-row" ref={rowRef}>
        <div className="tank">
          <div className="tank-inner green">
            <canvas ref={canvasARef} className="tank-canvas" onPointerDown={addLightWellFromEvent} />
          </div>
        </div>
        <div className="tank">
          <div className="tank-inner amber">
            <canvas ref={canvasBRef} className="tank-canvas" onPointerDown={addLightWellFromEvent} />
          </div>
        </div>
      </div>

      <div className="swarm-legend">
        <span className="swarm-badge green">
          <span className="badge-tag">RUST/WASM</span>
          <span className="value">{wasmMs.toFixed(2)}ms</span>
        </span>

        <div className="stats-row">
          <div className="stat-chip danger">
            <span className="stat-label">Pausas de GC</span>
            <span className="stat-value danger">{gcPauseCount}</span>
          </div>
          <div className="stat-chip amber">
            <span className="stat-label">JS em média</span>
            <span className="stat-value amber">{slowdownFactor.toFixed(1)}× mais lento</span>
          </div>
          <div className="stat-chip amber">
            <span className="stat-label">Pior pico (JS)</span>
            <span className="stat-value amber">{worstSpikeMs.toFixed(1)}ms</span>
          </div>
        </div>

        <span className="swarm-badge amber">
          <span className="value">{jsMs.toFixed(2)}ms</span>
          <span className="badge-tag">JAVASCRIPT</span>
        </span>
      </div>

      <div className="bottom-row">
        <div className="perf-panel-wrap">
          <PerfPanel samples={samples} />
        </div>
        <DensitySlider
          count={count}
          min={densityMin}
          max={densityMax}
          step={densityStep}
          onChange={onDensityChange}
        />
      </div>
    </div>
  )
}

export default SwarmCanvas
