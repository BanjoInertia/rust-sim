import './DensitySlider.css'

interface Props {
  count: number
  min: number
  max: number
  step: number
  onChange: (count: number) => void
}

function DensitySlider({ count, min, max, step, onChange }: Props) {
  return (
    <label className="density-slider">
      Densidade da colônia: <span className="count">{count}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={count}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}

export default DensitySlider
