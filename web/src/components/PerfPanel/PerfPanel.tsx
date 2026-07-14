import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import './PerfPanel.css'

export interface PerfSample {
  time: number
  wasmMs: number
  jsMs: number
  jsSpike: boolean
}

interface Props {
  samples: PerfSample[]
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: { value: number; dataKey: string }[] }) {
  if (!active || !payload?.length) return null
  const wasm = payload.find((p) => p.dataKey === 'wasmMs')
  const js = payload.find((p) => p.dataKey === 'jsMs')
  return (
    <div className="perf-tooltip">
      <div className="wasm-line">Câmara A (Wasm): {wasm?.value.toFixed(2)}ms</div>
      <div className="js-line">Câmara B (JS): {js?.value.toFixed(2)}ms</div>
    </div>
  )
}

function PerfPanel({ samples }: Props) {
  const peakIndices = useMemo(() => {
    const indices = new Set<number>()
    let runStart = -1
    let runMaxIndex = -1
    let runMaxValue = -Infinity

    const closeRun = () => {
      if (runMaxIndex !== -1) indices.add(runMaxIndex)
      runStart = -1
      runMaxIndex = -1
      runMaxValue = -Infinity
    }

    samples.forEach((sample, index) => {
      if (sample.jsSpike) {
        if (runStart === -1) runStart = index
        if (sample.jsMs > runMaxValue) {
          runMaxValue = sample.jsMs
          runMaxIndex = index
        }
      } else if (runStart !== -1) {
        closeRun()
      }
    })
    closeRun()

    return indices
  }, [samples])

  return (
    <div className="perf-panel">
      <ResponsiveContainer>
        <LineChart data={samples} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="time" tick={false} axisLine={{ stroke: 'var(--border)' }} />
          <YAxis unit="ms" width={64} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
          <Tooltip content={<CustomTooltip />} />
          <Line type="monotone" dataKey="wasmMs" stroke="#7dffb0" strokeWidth={2} dot={false} isAnimationActive={false} name="Câmara A (Wasm)" />
          <Line
            type="monotone"
            dataKey="jsMs"
            stroke="#ffb454"
            strokeWidth={2}
            dot={(props) => {
              if (!peakIndices.has(props.index)) return <g key={props.key} />
              return <circle key={props.key} cx={props.cx} cy={props.cy} r={4} fill="#ff3b3b" />
            }}
            isAnimationActive={false}
            name="Câmara B (JS)"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default PerfPanel
