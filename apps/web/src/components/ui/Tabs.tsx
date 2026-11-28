import type { LucideIcon } from "lucide-react"
import { type KeyboardEvent, type ReactNode, useRef } from "react"
import { cx } from "../../lib/cx"

export interface TabItem<T extends string> {
  readonly id: T
  readonly label: ReactNode
  readonly icon?: LucideIcon
}

interface TabsProps<T extends string> {
  /** Prefijo de ids para enlazar pestañas y paneles (`TabPanel` con el mismo prefijo). */
  readonly idPrefix: string
  readonly items: readonly TabItem<T>[]
  readonly value: T
  readonly onChange: (value: T) => void
  readonly label: string
  readonly className?: string
}

export const tabId = (prefix: string, id: string) => `${prefix}-tab-${id}`
export const panelId = (prefix: string, id: string) => `${prefix}-panel-${id}`

/** Lista de pestañas accesible (flechas, Inicio/Fin). */
export function Tabs<T extends string>({ idPrefix, items, value, onChange, label, className }: TabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const focusAt = (index: number) => {
    const n = items.length
    const i = ((index % n) + n) % n
    const item = items[i]
    if (!item) return
    onChange(item.id)
    refs.current[i]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = items.findIndex((t) => t.id === value)
    if (e.key === "ArrowRight") focusAt(current + 1)
    else if (e.key === "ArrowLeft") focusAt(current - 1)
    else if (e.key === "Home") focusAt(0)
    else if (e.key === "End") focusAt(items.length - 1)
    else return
    e.preventDefault()
  }

  return (
    <div role="tablist" aria-label={label} className={cx("ui-tabs", className)} onKeyDown={onKeyDown}>
      {items.map((item, i) => {
        const selected = item.id === value
        const Icon = item.icon
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, item.id)}
            aria-selected={selected}
            aria-controls={panelId(idPrefix, item.id)}
            tabIndex={selected ? 0 : -1}
            className={cx("ui-tabs__tab", selected && "ui-tabs__tab--active")}
            onClick={() => onChange(item.id)}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

interface TabPanelProps {
  readonly idPrefix: string
  readonly value: string
  readonly children: ReactNode
  readonly className?: string
}

export function TabPanel({ idPrefix, value, children, className }: TabPanelProps) {
  return (
    <div role="tabpanel" id={panelId(idPrefix, value)} aria-labelledby={tabId(idPrefix, value)} className={cx("ui-tabpanel", className)}>
      {children}
    </div>
  )
}
