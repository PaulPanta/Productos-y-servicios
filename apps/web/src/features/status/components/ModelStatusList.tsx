import { Cpu, Flame, RefreshCw } from "lucide-react"
import { Alert, Badge, Button, EmptyState, Spinner } from "../../../components/ui"
import { errorMessage } from "../../../lib/api"
import { useBackendState, useWarmup } from "../hooks/useHealth"
import { MODEL_STATE, TASK_LABEL } from "../utils/labels"

const formatUptime = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h} h ${m} min` : m > 0 ? `${m} min ${s % 60} s` : `${s} s`
}

export function ModelStatusList() {
  const { data, state, isPending, isError, error, refetch, isFetching } = useBackendState()
  const warmup = useWarmup()

  if (isPending) return <Spinner label="Consultando estado del servidor" />
  if (isError || !data) {
    return (
      <Alert
        tone="danger"
        title="Servidor sin conexión"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={isFetching} onClick={() => void refetch()}>
            Reintentar
          </Button>
        }
      >
        {errorMessage(error)}
      </Alert>
    )
  }

  return (
    <div className="stack">
      <div className="row row--between">
        <p className="subtle">Servidor activo desde hace {formatUptime(data.uptimeMs)}</p>
        <Button
          size="sm"
          variant="secondary"
          icon={Flame}
          loading={warmup.isPending}
          disabled={state === "ready"}
          onClick={() => warmup.mutate()}
        >
          Precalentar modelos
        </Button>
      </div>
      {data.models.length === 0 ? (
        <EmptyState compact icon={Cpu} title="Sin modelos registrados" />
      ) : (
        <ul className="model-list">
          {data.models.map((m) => {
            const meta = MODEL_STATE[m.state]
            return (
              <li key={m.id} className="model-list__item">
                <span className="model-list__icon" aria-hidden="true">
                  <Cpu size={18} />
                </span>
                <div className="grow">
                  <p className="model-list__task">{TASK_LABEL[m.task] ?? m.task}</p>
                  <p className="model-list__id mono">{m.id}</p>
                  <p className="subtle">{m.source}</p>
                  {m.detail && <p className="subtle">{m.detail}</p>}
                  {m.license && <p className="subtle">Licencia: {m.license}</p>}
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </li>
            )
          })}
        </ul>
      )}
      {warmup.isError && <Alert tone="danger">{errorMessage(warmup.error)}</Alert>}
    </div>
  )
}
