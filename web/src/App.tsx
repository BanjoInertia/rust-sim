import { useEffect, useState } from 'react'
import SwarmCanvas from './components/SwarmCanvas'
import ViewportHud from './components/ViewportHud'
import Starfield from './components/Starfield'
import WelcomeScreen from './components/WelcomeScreen/WelcomeScreen'
import Tour, { type TourStep } from './components/Tour/Tour'
import './App.css'

const TOUR_SEEN_KEY = 'swarm-divide-tour-seen'

const TOUR_STEPS: TourStep[] = [
  {
    selector: '.well-controls',
    title: 'Pontos de interação',
    text: 'Clique dentro de uma câmara pra criar até 3 pontos. Escolha aqui se eles atraem ou repelem o enxame.',
  },
  {
    selector: '.tanks-row',
    title: 'Duas colônias, lado a lado',
    text: 'A da esquerda roda em Rust/WebAssembly, a da direita em JavaScript puro — as duas seguem as mesmas regras e reagem aos mesmos pontos.',
  },
  {
    selector: '.swarm-legend',
    title: 'Onde a diferença aparece',
    text: 'Acompanhe o tempo de cálculo de cada colônia, as pausas de garbage collector do JS e o quanto ele fica mais lento que o Rust.',
  },
  {
    selector: '.bottom-row .density-slider',
    title: 'Aumente a densidade',
    text: 'Quanto mais partículas, mais visível fica o engasgo do JavaScript — o Rust continua fluido.',
  },
]

function App() {
  const [count, setCount] = useState(150)
  const [started, setStarted] = useState(false)
  const [showTour, setShowTour] = useState(false)
  const [showHelpHint, setShowHelpHint] = useState(false)

  useEffect(() => {
    if (!started) return
    if (localStorage.getItem(TOUR_SEEN_KEY)) return

    const timer = setTimeout(() => setShowTour(true), 600)
    return () => clearTimeout(timer)
  }, [started])

  useEffect(() => {
    if (!started) return
    if (!localStorage.getItem(TOUR_SEEN_KEY)) return

    const timer = setTimeout(() => setShowHelpHint(true), 1200)
    return () => clearTimeout(timer)
  }, [started])

  useEffect(() => {
    if (!showHelpHint) return
    const timer = setTimeout(() => setShowHelpHint(false), 5000)
    return () => clearTimeout(timer)
  }, [showHelpHint])

  const finishTour = () => {
    setShowTour(false)
    localStorage.setItem(TOUR_SEEN_KEY, '1')
    setTimeout(() => setShowHelpHint(true), 500)
  }

  return (
    <>
      <Starfield />
      <ViewportHud />
      <div className="crt-sweep" />
      <div className="page">
        {started ? (
          <div className="app-content">
            <header className="hero">
              <span className="eyebrow">// RUST/WASM vs JAVASCRIPT — FEED AO VIVO //</span>
              <h1>SWARM DIVIDE</h1>
              <p className="tagline">
                Rust/WebAssembly vs JavaScript puro, lado a lado. Clique pra criar pontos que atraem ou repelem o
                enxame.
              </p>
            </header>

            <main className="stage">
              <SwarmCanvas count={count} densityMin={20} densityMax={5000} densityStep={20} onDensityChange={setCount} />
            </main>

            <footer className="footnote">RUST · WEBASSEMBLY · REACT · THREE.JS</footer>
          </div>
        ) : (
          <WelcomeScreen onStart={() => setStarted(true)} />
        )}
      </div>

      {started && (
        <>
          <button
            className="help-button"
            onClick={() => {
              setShowTour(true)
              setShowHelpHint(false)
            }}
            title="Mostrar tutorial"
          >
            ?
          </button>

          {showHelpHint && <div className="help-hint">Reabra o tutorial aqui</div>}

          {showTour && <Tour steps={TOUR_STEPS} onDone={finishTour} />}
        </>
      )}
    </>
  )
}

export default App
