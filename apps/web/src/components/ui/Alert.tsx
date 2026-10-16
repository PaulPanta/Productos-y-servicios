import { AlertTriangle, CheckCircle2, Info, type LucideIcon, XCircle } from "lucide-react"
import type { ReactNode } from "react"
import { cx } from "../../lib/cx"

export type AlertTone = "info" | "success" | "warning" | "danger"

const ICONS: Record<AlertTone, LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
}

interface AlertProps {
  readonly tone?: AlertTone
  readonly title?: ReactNode
  readonly children?: ReactNode
  readonly action?: ReactNode
  readonly className?: string
  readonly icon?: LucideIcon
}

export function Alert({ tone = "info", title, children, action, className, icon }: AlertProps) {
  const Icon = icon ?? ICONS[tone]
  return (
    <div className={cx("ui-alert", `ui-alert--${tone}`, className)} role={tone === "danger" || tone === "warning" ? "alert" : "status"}>
      <Icon size={18} aria-hidden="true" className="ui-alert__icon" />
      <div className="ui-alert__body">
        {title && <p className="ui-alert__title">{title}</p>}
        {children && <div className="ui-alert__text">{children}</div>}
      </div>
      {action && <div className="ui-alert__action">{action}</div>}
    </div>
  )
}
