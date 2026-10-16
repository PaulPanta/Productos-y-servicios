import { Loader2, type LucideIcon } from "lucide-react"
import type { ButtonHTMLAttributes } from "react"
import { cx } from "../../lib/cx"
import type { ButtonSize, ButtonVariant } from "./Button"

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly icon: LucideIcon
  /** Texto accesible obligatorio (se usa como aria-label y tooltip). */
  readonly label: string
  readonly variant?: ButtonVariant
  readonly size?: ButtonSize
  readonly loading?: boolean
  readonly pressed?: boolean
}

export function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  loading = false,
  pressed,
  disabled,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const iconSize = size === "sm" ? 15 : size === "lg" ? 22 : 18
  return (
    <button
      type={type}
      className={cx("ui-btn", "ui-icon-btn", `ui-btn--${variant}`, `ui-btn--${size}`, className)}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 size={iconSize} aria-hidden="true" className="ui-spinner__icon" /> : <Icon size={iconSize} aria-hidden="true" />}
    </button>
  )
}
