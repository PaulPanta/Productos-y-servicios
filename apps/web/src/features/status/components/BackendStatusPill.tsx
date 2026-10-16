import { CircleCheck, CircleDashed, CloudOff, Loader2, TriangleAlert } from "lucide-react"
import { NavLink } from "react-router-dom"
import { Badge } from "../../../components/ui"
import { useBackendState } from "../hooks/useHealth"
import { BACKEND_STATE } from "../utils/labels"

const ICONS = {
  checking: CircleDashed,
  offline: CloudOff,
  loading: Loader2,
  idle: CircleDashed,
  degraded: TriangleAlert,
  ready: CircleCheck,
} as const

/** Indicador compacto del estado del backend en la cabecera (enlaza a "Acerca"). */
export function BackendStatusPill() {
  const { state } = useBackendState()
  const meta = BACKEND_STATE[state]
  return (
    <NavLink to="/acerca" className="status-pill" aria-label={`Estado: ${meta.label}. Ver detalles`} data-state={state}>
      <Badge tone={meta.tone} icon={ICONS[state]}>
        <span className="status-pill__text">{meta.label}</span>
      </Badge>
    </NavLink>
  )
}
