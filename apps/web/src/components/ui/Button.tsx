import { Loader2, type LucideIcon } from "lucide-react"
import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "../../lib/cx"

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft"
export type ButtonSize = "sm" | "md" | "lg"

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant
  readonly size?: ButtonSize
  readonly icon?: LucideIcon
  readonly iconRight?: LucideIcon
  readonly loading?: boolean
  readonly block?: boolean
  readonly children?: ReactNode
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  block = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const iconSize = size === "sm" ? 15 : size === "lg" ? 20 : 17
  return (
    <button
      type={type}
      className={cx("ui-btn", `ui-btn--${variant}`, `ui-btn--${size}`, block && "ui-btn--block", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 size={iconSize} aria-hidden="true" className="ui-spinner__icon" />
      ) : (
        Icon && <Icon size={iconSize} aria-hidden="true" />
      )}
      {children !== undefined && <span className="ui-btn__label">{children}</span>}
      {IconRight && !loading && <IconRight size={iconSize} aria-hidden="true" />}
    </button>
  )
}
