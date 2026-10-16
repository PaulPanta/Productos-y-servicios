import { cx } from "../../lib/cx"

interface ProgressBarProps {
  /** 0..1 */
  readonly value: number
  readonly label: string
  readonly tone?: "primary" | "success" | "warning" | "accent"
  readonly className?: string
}

export function ProgressBar({ value, label, tone = "primary", className }: ProgressBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div
      className={cx("ui-progress", `ui-progress--${tone}`, className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <span className="ui-progress__bar" style={{ width: `${pct}%` }} />
    </div>
  )
}
