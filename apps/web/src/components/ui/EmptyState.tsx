import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cx } from "../../lib/cx"

interface EmptyStateProps {
  readonly icon: LucideIcon
  readonly title: ReactNode
  readonly description?: ReactNode
  readonly action?: ReactNode
  readonly compact?: boolean
  readonly className?: string
}

export function EmptyState({ icon: Icon, title, description, action, compact, className }: EmptyStateProps) {
  return (
    <div className={cx("ui-empty", compact && "ui-empty--compact", className)}>
      <span className="ui-empty__icon" aria-hidden="true">
        <Icon size={compact ? 22 : 28} />
      </span>
      <p className="ui-empty__title">{title}</p>
      {description && <p className="ui-empty__desc">{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  )
}
