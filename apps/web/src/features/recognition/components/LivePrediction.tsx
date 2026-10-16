import type { ClassificationResult } from "@senas/shared"
import { Hand, ScanLine } from "lucide-react"
import { Button, ProgressBar } from "../../../components/ui"

interface LivePredictionProps {
  readonly prediction: ClassificationResult | null
  readonly onCapture: () => void
  readonly capturing: boolean
  readonly canCapture: boolean
}

const pct = (v: number) => `${Math.round(v * 100)}%`

/** Letra estimada en tiempo real en el navegador (k-NN sobre plantillas). */
export function LivePrediction({ prediction, onCapture, capturing, canCapture }: LivePredictionProps) {
  const top = prediction?.topK.slice(0, 3) ?? []
  return (
    <section className="live-prediction" aria-labelledby="live-title">
      <div className="live-prediction__main">
        <div className="live-prediction__letter" aria-live="polite" data-testid="live-letter">
          {prediction?.label ?? <Hand size={26} aria-label="Sin letra" />}
        </div>
        <div className="grow stack" style={{ gap: 6 }}>
          <h3 id="live-title" className="section-title">
            Vista previa de letra
          </h3>
          <ProgressBar value={prediction?.confidence ?? 0} label="Confianza de la letra" tone="success" />
          <p className="subtle">
            {prediction?.label ? `Confianza ${pct(prediction.confidence)}` : "Forma una letra estática frente a la cámara."}
          </p>
        </div>
      </div>
      {top.length > 0 && (
        <ol className="live-prediction__top" aria-label="Tres letras más probables">
          {top.map((p) => (
            <li key={p.label}>
              <span className="mono">{p.label}</span>
              <span className="subtle">{pct(p.score)}</span>
            </li>
          ))}
        </ol>
      )}
      <Button variant="soft" icon={ScanLine} onClick={onCapture} loading={capturing} disabled={!canCapture} block>
        Capturar letra
      </Button>
    </section>
  )
}
