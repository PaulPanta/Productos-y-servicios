import { useId } from "react"
import { cx } from "../../lib/cx"

interface SliderProps {
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step?: number
  readonly onChange: (value: number) => void
  readonly format?: (value: number) => string
  readonly className?: string
  readonly disabled?: boolean
}

export function Slider({ label, value, min, max, step = 1, onChange, format, className, disabled }: SliderProps) {
  const id = useId()
  const text = format ? format(value) : String(value)
  const pct = ((value - min) / (max - min || 1)) * 100
  return (
    <div className={cx("ui-slider", className)}>
      <label htmlFor={id} className="ui-slider__label">
        {label}
        <output htmlFor={id} className="ui-slider__value">
          {text}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--ui-slider-pct": `${pct}%` } as React.CSSProperties}
      />
    </div>
  )
}
