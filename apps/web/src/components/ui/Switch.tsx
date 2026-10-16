import { type ReactNode, useId } from "react"
import { cx } from "../../lib/cx"

interface SwitchProps {
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly label: ReactNode
  readonly description?: ReactNode
  readonly disabled?: boolean
  readonly className?: string
  readonly id?: string
}

/** Interruptor accesible (role="switch" + aria-checked), operable con teclado. */
export function Switch({ checked, onChange, label, description, disabled, className, id }: SwitchProps) {
  const autoId = useId()
  const switchId = id ?? `switch-${autoId}`
  const descId = description ? `${switchId}-desc` : undefined
  return (
    <div className={cx("ui-switch", disabled && "ui-switch--disabled", className)}>
      <button
        type="button"
        role="switch"
        id={switchId}
        aria-checked={checked}
        aria-describedby={descId}
        disabled={disabled}
        className="ui-switch__track"
        onClick={() => onChange(!checked)}
      >
        <span className="ui-switch__thumb" aria-hidden="true" />
      </button>
      <span className="ui-switch__text">
        <label htmlFor={switchId} className="ui-switch__label">
          {label}
        </label>
        {description && (
          <span id={descId} className="ui-switch__desc">
            {description}
          </span>
        )}
      </span>
    </div>
  )
}
