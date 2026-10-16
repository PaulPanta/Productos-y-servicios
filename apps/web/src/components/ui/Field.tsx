import type { LucideIcon } from "lucide-react"
import { type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useId } from "react"
import { cx } from "../../lib/cx"

interface FieldShellProps {
  readonly id: string
  readonly label: ReactNode
  readonly hideLabel?: boolean
  readonly hint?: ReactNode
  readonly className?: string
  readonly children: ReactNode
}

function FieldShell({ id, label, hideLabel, hint, className, children }: FieldShellProps) {
  return (
    <div className={cx("ui-field", className)}>
      <label htmlFor={id} className={cx("ui-field__label", hideLabel && "sr-only")}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="ui-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  )
}

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  readonly label: ReactNode
  readonly hideLabel?: boolean
  readonly hint?: ReactNode
  readonly icon?: LucideIcon
  readonly fieldClassName?: string
}

export function Input({ label, hideLabel, hint, icon: Icon, fieldClassName, className, ...rest }: InputProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hideLabel={hideLabel} hint={hint} className={fieldClassName}>
      <div className={cx("ui-input", Icon && "ui-input--icon")}>
        {Icon && <Icon size={17} aria-hidden="true" className="ui-input__icon" />}
        <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={cx("ui-input__control", className)} {...rest} />
      </div>
    </FieldShell>
  )
}

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  readonly label: ReactNode
  readonly hideLabel?: boolean
  readonly hint?: ReactNode
  readonly fieldClassName?: string
}

export function TextArea({ label, hideLabel, hint, fieldClassName, className, rows = 3, ...rest }: TextAreaProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hideLabel={hideLabel} hint={hint} className={fieldClassName}>
      <textarea id={id} rows={rows} aria-describedby={hint ? `${id}-hint` : undefined} className={cx("ui-textarea", className)} {...rest} />
    </FieldShell>
  )
}

interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  readonly label: ReactNode
  readonly hideLabel?: boolean
  readonly fieldClassName?: string
}

export function Select({ label, hideLabel, fieldClassName, className, children, ...rest }: SelectProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} hideLabel={hideLabel} className={fieldClassName}>
      <select id={id} className={cx("ui-select", className)} {...rest}>
        {children}
      </select>
    </FieldShell>
  )
}
