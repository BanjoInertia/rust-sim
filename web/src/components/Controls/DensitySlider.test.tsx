import { render, screen, fireEvent } from '@testing-library/react'
import DensitySlider from './DensitySlider'

test('mostra a contagem atual de criaturas', () => {
  render(<DensitySlider count={150} min={20} max={5000} step={20} onChange={() => {}} />)
  expect(screen.getByText('150')).toBeInTheDocument()
})

test('chama onChange com o novo valor numerico ao arrastar o slider', () => {
  const handleChange = jest.fn()
  render(<DensitySlider count={150} min={20} max={5000} step={20} onChange={handleChange} />)

  const slider = screen.getByRole('slider')
  fireEvent.change(slider, { target: { value: '3000' } })

  expect(handleChange).toHaveBeenCalledWith(3000)
})

test('respeita os limites min/max/step informados', () => {
  render(<DensitySlider count={150} min={20} max={5000} step={20} onChange={() => {}} />)
  const slider = screen.getByRole('slider')

  expect(slider).toHaveAttribute('min', '20')
  expect(slider).toHaveAttribute('max', '5000')
  expect(slider).toHaveAttribute('step', '20')
})
