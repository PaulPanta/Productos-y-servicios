import type { LucideIcon } from "lucide-react"
import type { HTMLAttributes, ReactNode } from "react"
import { cx } from "../../lib/cx"

interface CardProps extends HTMLAttributes<HTMLElement> {
  readonly as?: "section" | "article" | "div" | "aside"
  readonly padded?: boolean
  readonly tone?: "default" | "deaf" | "hearing"
}

export function Card({ as: Tag = "section", padded = true, tone = "default", className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx("ui-card", padded && "ui-card--padded", tone !== "default" && `ui-card--${tone}`, className)} {...rest}>
      {children}
    </Tag>
  )
}

interface CardHeaderProps {
  readonly title: ReactNode
  readonly subtitle?: ReactNode
  readonly icon?: LucideIcon
  readonly actions?: ReactNode
  readonly level?: 2 | 3
  readonly id?: string
}

export function CardHeader({ title, subtitle, icon: Icon, actions, level = 2, id }: CardHeaderProps) {
  const Heading = level === 2 ? "h2" : "h3"
  return (
    <header className="ui-card__header">
      <div className="ui-card__heading">
        {Icon && (
          <span className="ui-card__icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
        <div className="ui-card__titles">
          <Heading className="ui-card__title" id={id}>
            {title}
          </Heading>
          {subtitle && <p className="ui-card__subtitle">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="ui-card__actions">{actions}</div>}
    </header>
  )
}
