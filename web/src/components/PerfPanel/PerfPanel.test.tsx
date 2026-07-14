import { render } from '@testing-library/react'
import PerfPanel, { type PerfSample } from './PerfPanel'

function makeSample(overrides: Partial<PerfSample>): PerfSample {
  return { time: 0, wasmMs: 3, jsMs: 6, jsSpike: false, ...overrides }
}

test('renderiza sem quebrar quando nao ha amostras ainda', () => {
  const { container } = render(<PerfPanel samples={[]} />)
  expect(container).toBeInTheDocument()
})

test('renderiza o grafico quando ha amostras de performance', () => {
  const samples = [
    makeSample({ time: 0, wasmMs: 3, jsMs: 5 }),
    makeSample({ time: 50, wasmMs: 3.2, jsMs: 5.5 }),
    makeSample({ time: 100, wasmMs: 3.1, jsMs: 18, jsSpike: true }),
  ]
  const { container } = render(<PerfPanel samples={samples} />)
  expect(container.querySelector('.recharts-responsive-container')).toBeInTheDocument()
})
