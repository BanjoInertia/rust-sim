import { useEffect, useState } from 'react'
import './ViewportHud.css'

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return 'T+' + [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

function ViewportHud() {
  const [elapsed, setElapsed] = useState(0)
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight })

  useEffect(() => {
    const start = performance.now()
    const interval = setInterval(() => {
      setElapsed((performance.now() - start) / 1000)
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <div className="viewport-hud">
      <span className="vh-corner tl" />
      <span className="vh-corner tr" />
      <span className="vh-corner bl" />
      <span className="vh-corner br" />

      <span className="vh-item top-left">
        <span className="pulse-dot" /> LIVE
      </span>
      <span className="vh-item top-right">{formatElapsed(elapsed)}</span>
      <span className="vh-item bottom-left">
        RES {viewport.width}×{viewport.height}
      </span>
      <span className="vh-item stamp">NODE 0x7A3F · ONLINE</span>
      <span className="vh-item side-label">SWARM DIVIDE // OBSERVAÇÃO DE CAMPO</span>
    </div>
  )
}

export default ViewportHud
