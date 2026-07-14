import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './Tour.css'

export interface TourStep {
  selector: string
  title: string
  text: string
}

interface Props {
  steps: TourStep[]
  onDone: () => void
}

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const CARD_WIDTH = 300
const GAP = 12
const INITIAL_HEIGHT_GUESS = 190

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function Tour({ steps, onDone }: Props) {
  const [stepIndex, setStepIndex] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [cardHeight, setCardHeight] = useState(INITIAL_HEIGHT_GUESS)
  const cardRef = useRef<HTMLDivElement>(null)

  const step = steps[stepIndex]

  useEffect(() => {
    const measure = () => {
      const el = document.querySelector(step.selector)
      if (!el) {
        setRect(null)
        return
      }
      const box = el.getBoundingClientRect()
      setRect({ top: box.top, left: box.left, width: box.width, height: box.height })
    }

    measure()
    window.addEventListener('resize', measure)
    const interval = setInterval(measure, 300)
    return () => {
      window.removeEventListener('resize', measure)
      clearInterval(interval)
    }
  }, [step])

  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight
    if (height && Math.abs(height - cardHeight) > 2) {
      setCardHeight(height)
    }
  })

  if (!rect) return null

  const spaceAbove = rect.top
  const spaceBelow = window.innerHeight - (rect.top + rect.height)
  const spaceLeft = rect.left
  const spaceRight = window.innerWidth - (rect.left + rect.width)

  const fitsBelow = spaceBelow >= cardHeight + GAP * 2
  const fitsAbove = spaceAbove >= cardHeight + GAP * 2
  const fitsLeft = spaceLeft >= CARD_WIDTH + GAP * 2
  const fitsRight = spaceRight >= CARD_WIDTH + GAP * 2

  let placement: 'below' | 'above' | 'left' | 'right'
  if (fitsBelow) placement = 'below'
  else if (fitsAbove) placement = 'above'
  else if (fitsLeft) placement = 'left'
  else if (fitsRight) placement = 'right'
  else placement = spaceBelow >= spaceAbove ? 'below' : 'above'

  let cardTop: number
  let cardLeft: number

  if (placement === 'left' || placement === 'right') {
    cardTop = rect.top + rect.height / 2 - cardHeight / 2
    cardLeft = placement === 'left' ? rect.left - GAP - CARD_WIDTH : rect.left + rect.width + GAP
  } else {
    cardTop = placement === 'above' ? rect.top - GAP - cardHeight : rect.top + rect.height + GAP
    cardLeft = rect.left
  }

  cardTop = clamp(cardTop, GAP, window.innerHeight - cardHeight - GAP)
  cardLeft = clamp(cardLeft, GAP, window.innerWidth - CARD_WIDTH - GAP)

  const isLast = stepIndex === steps.length - 1

  return (
    <div className="tour-layer">
      <div
        className="tour-highlight"
        style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
      />
      <div ref={cardRef} className="tour-card" style={{ top: cardTop, left: cardLeft, width: CARD_WIDTH }}>
        <span className="tour-step-count">
          {stepIndex + 1}/{steps.length}
        </span>
        <h3 className="tour-title">{step.title}</h3>
        <p className="tour-text">{step.text}</p>
        <div className="tour-actions">
          <button className="tour-skip" onClick={onDone}>
            Pular
          </button>
          <button
            className="tour-next"
            onClick={() => (isLast ? onDone() : setStepIndex((i) => i + 1))}
          >
            {isLast ? 'Concluir' : 'Próximo'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default Tour
