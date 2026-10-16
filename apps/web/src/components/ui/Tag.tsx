import { X } from "lucide-react"
import type { ReactNode } from "react"
import { cx } from "../../lib/cx"

interface TagProps {
  readonly children: ReactNode
  readonly onRemove?: () => void
  readonly removeLabel?: string
  readonly tone?: "neutral" | "primary" | "deaf" | "hearing"
  readonly active?: boolean
  readonly className?: string
}

/** Chip/etiqueta, opcionalmente removible. */
export function Tag({ children, onRemove, removeLabel = "Quitar", tone = "neutral", active, className }: TagProps) {
  return (
    <span className={cx("ui-tag", `ui-tag--${tone}`, active && "ui-tag--active", className)}>
      <span className="ui-tag__label">{children}</span>
      {onRemove && (
        <button type="button" className="ui-tag__remove" onClick={onRemove} aria-label={removeLabel} title={removeLabel}>
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </span>
  )
}
