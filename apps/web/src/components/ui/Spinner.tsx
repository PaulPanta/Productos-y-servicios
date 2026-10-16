import { Loader2 } from "lucide-react"
import { cx } from "../../lib/cx"

interface SpinnerProps {
  readonly size?: number
  readonly label?: string
  readonly className?: string
}

export function Spinner({ size = 18, label = "Cargando", className }: SpinnerProps) {
  return (
    <span className={cx("ui-spinner", className)} role="status" aria-live="polite">
      <Loader2 size={size} aria-hidden="true" className="ui-spinner__icon" />
      <span className="sr-only">{label}</span>
    </span>
  )
}
