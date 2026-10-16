import { Database, RefreshCw, Trash2 } from "lucide-react"
import { Alert, Badge, Button, EmptyState, IconButton, Spinner } from "../../../components/ui"
import { errorMessage } from "../../../lib/api"
import { useDeleteSample, useSamples } from "../hooks/useSamples"

/** Lista de muestras personales guardadas en el servidor, con borrado por etiqueta. */
export function SampleList() {
  const samples = useSamples()
  const remove = useDeleteSample()

  if (samples.isPending) return <Spinner label="Cargando muestras" />
  if (samples.isError) {
    return (
      <Alert
        tone="danger"
        title="No se pudieron cargar las muestras"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={samples.isFetching} onClick={() => void samples.refetch()}>
            Reintentar
          </Button>
        }
      >
        {errorMessage(samples.error)}
      </Alert>
    )
  }
  if (samples.data.length === 0) {
    return (
      <EmptyState
        icon={Database}
        title="Todavía no hay muestras"
        description="Graba algunas repeticiones de letras o palabras para que el reconocimiento se adapte a tus manos."
      />
    )
  }
  return (
    <div className="stack">
      <ul className="sample-list" data-testid="sample-list">
        {samples.data.map((s) => (
          <li key={`${s.kind}-${s.label}`} className="sample-list__item">
            <span className="sample-list__label">{s.label}</span>
            <Badge tone={s.kind === "word" ? "primary" : "deaf"}>{s.kind === "word" ? "Palabra" : "Letra"}</Badge>
            <span className="subtle grow">
              {s.count} muestra{s.count === 1 ? "" : "s"}
            </span>
            <IconButton
              icon={Trash2}
              label={`Eliminar muestras de ${s.label}`}
              size="sm"
              variant="ghost"
              loading={remove.isPending && remove.variables === s.label}
              onClick={() => remove.mutate(s.label)}
            />
          </li>
        ))}
      </ul>
      {remove.isError && <Alert tone="danger">{errorMessage(remove.error)}</Alert>}
    </div>
  )
}
