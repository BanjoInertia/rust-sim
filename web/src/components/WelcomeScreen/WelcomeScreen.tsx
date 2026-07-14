import { useState } from 'react'
import './WelcomeScreen.css'

const EXIT_DURATION_MS = 320

interface Props {
  onStart: () => void
}

function WelcomeScreen({ onStart }: Props) {
  const [leaving, setLeaving] = useState(false)

  const handleStart = () => {
    setLeaving(true)
    setTimeout(onStart, EXIT_DURATION_MS)
  }

  return (
    <div className={`welcome${leaving ? ' leaving' : ''}`}>
      <div className="welcome-card">
        <span className="welcome-eyebrow">// SESSÃO NÃO INICIADA //</span>
        <h1>SWARM DIVIDE</h1>
        <p className="welcome-text">
          Duas colônias de criaturas luminosas, lado a lado — uma calculada em Rust/WebAssembly, a outra em
          JavaScript puro. As duas seguem as mesmas regras de bando e reagem aos mesmos estímulos, mas conforme a
          densidade do enxame cresce, uma continua fluida e a outra engasga — ao vivo, na tela.
        </p>
        <ul className="welcome-list">
          <li>Clique dentro de uma câmara pra criar até 3 pontos de interação</li>
          <li>Alterne entre atrair e repelir o enxame nesses pontos</li>
          <li>Use o slider abaixo pra aumentar a densidade da colônia</li>
          <li>Observe a câmara JavaScript falhar quando o garbage collector entra em ação</li>
        </ul>
        <button className="welcome-button" onClick={handleStart}>
          Iniciar sessão
        </button>
      </div>
    </div>
  )
}

export default WelcomeScreen
