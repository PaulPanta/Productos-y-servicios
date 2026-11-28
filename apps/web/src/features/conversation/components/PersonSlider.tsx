import { Ear, Hand } from "lucide-react"
import { type ReactNode, type TouchEvent, useRef } from "react"
import { panelId, type TabItem, Tabs, tabId } from "../../../components/ui"

export type ConversationView = "deaf" | "hearing"

const ID_PREFIX = "duo"

const ITEMS: readonly TabItem<ConversationView>[] = [
  {
    id: "deaf",
    icon: Hand,
    label: (
      <span className="duo__label">
        <span className="duo__label-main">Persona sorda</span>
        <span className="duo__label-sub">Seña → texto y voz</span>
      </span>
    ),
  },
  {
    id: "hearing",
    icon: Ear,
    label: (
      <span className="duo__label">
        <span className="duo__label-main">Persona oyente</span>
        <span className="duo__label-sub">Voz → avatar en señas</span>
      </span>
    ),
  },
]

/** Elementos donde un gesto horizontal tiene otro significado (escribir, mover un control). */
const NO_SWIPE = "input, textarea, select, [role='slider'], [data-no-swipe]"
const SWIPE_MIN_PX = 64
const SWIPE_MAX_MS = 700

interface PersonSliderProps {
  readonly view: ConversationView
  readonly onViewChange: (view: ConversationView) => void
  readonly deaf: ReactNode
  readonly hearing: ReactNode
  /** Contenido común (preferencias, avisos) que va entre el botón de cambio y las dos partes. */
  readonly intro?: ReactNode
}

/**
 * Una sola página con dos partes que se deslizan: la persona sorda (señas) y la persona oyente (voz y avatar).
 * Ambas partes permanecen montadas para no perder la cámara, la grabación ni lo escrito; la parte oculta queda
 * inerte (sin foco ni lectura por pantalla) y deja de ocupar alto cuando termina la animación.
 */
export function PersonSlider({ view, onViewChange, deaf, hearing, intro }: PersonSliderProps) {
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const point = e.touches[0]
    const target = e.target instanceof Element ? e.target : null
    touch.current =
      point && e.touches.length === 1 && !target?.closest(NO_SWIPE) ? { x: point.clientX, y: point.clientY, t: Date.now() } : null
  }

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touch.current
    const point = e.changedTouches[0]
    touch.current = null
    if (!start || !point) return
    const dx = point.clientX - start.x
    const dy = point.clientY - start.y
    const horizontal = Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - start.t <= SWIPE_MAX_MS
    if (!horizontal) return
    if (dx < 0 && view === "deaf") onViewChange("hearing")
    else if (dx > 0 && view === "hearing") onViewChange("deaf")
  }

  const pane = (id: ConversationView, children: ReactNode) => (
    <section
      role="tabpanel"
      id={panelId(ID_PREFIX, id)}
      aria-labelledby={tabId(ID_PREFIX, id)}
      className="duo__pane"
      data-active={view === id}
      inert={view !== id}
    >
      {children}
    </section>
  )

  return (
    <div className="duo" data-view={view}>
      <Tabs
        idPrefix={ID_PREFIX}
        items={ITEMS}
        value={view}
        onChange={onViewChange}
        label="Cambiar entre persona sorda y persona oyente"
        className="duo__tabs"
      />
      {intro}
      <div className="duo__viewport" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={() => (touch.current = null)}>
        <div className="duo__track">
          {pane("deaf", deaf)}
          {pane("hearing", hearing)}
        </div>
      </div>
      <p className="duo__hint" aria-hidden="true">
        {view === "deaf" ? "Desliza a la izquierda para pasar a la persona oyente" : "Desliza a la derecha para volver a la persona sorda"}
      </p>
    </div>
  )
}
