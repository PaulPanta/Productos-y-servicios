import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cx } from "../../lib/cx"

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "accent" | "deaf" | "hearing"

interface BadgeProps {
  readonly tone?: BadgeTone
  readonly icon?: LucideIcon
  readonly children: ReactNode
  readonly className?: string
  readonly title?: string
}

export function Badge({ tone = "neutral", icon: Icon, children, className, title }: BadgeProps) {
  return (
    <span className={cx("ui-badge", `ui-badge--${tone}`, className)} title={title}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      {children}
    </span>
  )
}
