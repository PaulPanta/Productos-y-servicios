import { Check, Sparkles, X } from "lucide-react"
import { Badge, Button, Card } from "../../../components/ui"
import type { Candidate, RecognitionOutcome } from "../hooks/useRecognition"

interface RecognitionResultProps {
  readonly outcome: RecognitionOutcome
  readonly onAccept: (c: Candidate) => void
  readonly onDiscard: () => void
}

const pct = (v: number) => `${Math.round(v * 100)}%`

/** Resultado de un segmento reconocido: aceptar (añade al mensaje) o descartar. */
export function RecognitionResult({ outcome, onAccept, onDiscard }: RecognitionResultProps) {
  const { best } = outcome
  const alternatives = outcome.candidates.filter((c) => c.label !== best?.label).slice(0, 3)
  return (
    <Card as="div" className="recognition-result" aria-live="polite" data-testid="recognition-result">
      <div className="recognition-result__head">
        <Sparkles size={18} aria-hidden="true" className="recognition-result__icon" />
        {best ? (
          <div className="grow">
            <p className="recognition-result__label">{best.label}</p>
            <div className="row">
              <Badge tone={best.kind === "word" ? "primary" : "deaf"}>{best.kind === "word" ? "Palabra" : "Letra"}</Badge>
              <Badge tone="neutral">{pct(best.score)}</Badge>
              {outcome.source === "local" && <Badge tone="warning">Local</Badge>}
            </div>
          </div>
        ) : (
          <p className="grow">No se reconoció ninguna seña. Intenta de nuevo con la mano bien iluminada.</p>
        )}
      </div>
      {alternatives.length > 0 && (
        <div className="recognition-result__alts">
          <span className="subtle">¿Otra opción?</span>
          {alternatives.map((c) => (
            <Button key={`${c.kind}-${c.label}`} size="sm" variant="secondary" onClick={() => onAccept(c)}>
              {c.label} <span className="subtle">{pct(c.score)}</span>
            </Button>
          ))}
        </div>
      )}
      <div className="row">
        {best && (
          <Button icon={Check} onClick={() => onAccept(best)}>
            Aceptar
          </Button>
        )}
        <Button variant="ghost" icon={X} onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </Card>
  )
}
