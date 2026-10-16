import { Flame, RefreshCw } from "lucide-react"
import { Alert, Button } from "../../../components/ui"
import { errorMessage } from "../../../lib/api"
import { useBackendState, useWarmup } from "../hooks/useHealth"

/** Aviso contextual cuando el backend no está disponible o los modelos todavía cargan. */
export function BackendAlert() {
  const { state, refetch, isFetching, data } = useBackendState()
  const warmup = useWarmup()

  if (state === "offline") {
    return (
      <Alert
        tone="danger"
        title="No hay conexión con el servidor"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={isFetching} onClick={() => void refetch()}>
            Reintentar
          </Button>
        }
      >
        Las traducciones en el servidor (voz, audio y reconocimiento de secuencias) no están disponibles. La vista previa de letras y el
        avatar siguen funcionando en el navegador.
      </Alert>
    )
  }
  if (state === "idle") {
    return (
      <Alert
        tone="info"
        title="Modelos de voz en espera"
        action={
          <Button size="sm" variant="secondary" icon={Flame} loading={warmup.isPending} onClick={() => warmup.mutate()}>
            Precalentar modelos
          </Button>
        }
      >
        Se cargan automáticamente al primer uso (la primera vez puede tardar ~15 s). Puedes precalentarlos ahora.
        {warmup.isError && <span> {errorMessage(warmup.error)}</span>}
      </Alert>
    )
  }
  if (state === "loading" || state === "degraded") {
    const pending = data?.models.filter((m) => m.state !== "ready").map((m) => m.id) ?? []
    return (
      <Alert
        tone="warning"
        title={state === "loading" ? "Cargando modelos de IA…" : "Algunos modelos no están listos"}
        action={
          <Button size="sm" variant="secondary" icon={Flame} loading={warmup.isPending} onClick={() => warmup.mutate()}>
            Precalentar modelos
          </Button>
        }
      >
        {pending.length > 0 ? `Pendientes: ${pending.join(", ")}.` : "Esto puede tardar unos segundos la primera vez."}
        {warmup.isError && <span> {errorMessage(warmup.error)}</span>}
      </Alert>
    )
  }
  return null
}
