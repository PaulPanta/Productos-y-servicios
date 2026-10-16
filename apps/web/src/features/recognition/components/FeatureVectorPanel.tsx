import { FEATURE_NAMES } from "@senas/shared"
import { Activity } from "lucide-react"
import { memo } from "react"
import { EmptyState } from "../../../components/ui"
import type { HandVector } from "../utils/vectorize"

const LANDMARK_NAMES = [
  "muñeca",
  "pulgar CMC",
  "pulgar MCP",
  "pulgar IP",
  "pulgar punta",
  "índice MCP",
  "índice PIP",
  "índice DIP",
  "índice punta",
  "medio MCP",
  "medio PIP",
  "medio DIP",
  "medio punta",
  "anular MCP",
  "anular PIP",
  "anular DIP",
  "anular punta",
  "meñique MCP",
  "meñique PIP",
  "meñique DIP",
  "meñique punta",
]
const AXES = ["x", "y", "z"] as const

const featureLabel = (i: number) => FEATURE_NAMES[i] ?? `f${i}`
const landmarkLabel = (i: number) => `${LANDMARK_NAMES[Math.floor(i / 3)] ?? "?"} · ${AXES[i % 3]}`

interface BarsProps {
  readonly values: readonly number[]
  /** Valor absoluto que llena media altura. */
  readonly range: number
  readonly labelOf: (i: number) => string
  readonly caption: string
  readonly testId: string
}

/** Barras divergentes alrededor de 0 (positivo arriba, negativo abajo). */
const Bars = memo(function Bars({ values, range, labelOf, caption, testId }: BarsProps) {
  return (
    <figure className="vector-bars" data-testid={testId}>
      <figcaption className="vector-bars__caption">
        {caption} <span className="mono subtle">[{values.length}]</span>
      </figcaption>
      <div className="vector-bars__plot" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
        {values.map((v, i) => {
          const h = Math.min(1, Math.abs(v) / range) * 50
          const label = labelOf(i)
          const text = `${label} = ${v.toFixed(3)}`
          return (
            <span key={label} className="vector-bars__cell" title={text}>
              <span
                className={v >= 0 ? "vector-bars__bar vector-bars__bar--pos" : "vector-bars__bar vector-bars__bar--neg"}
                style={v >= 0 ? { bottom: "50%", height: `${h}%` } : { top: "50%", height: `${h}%` }}
              />
            </span>
          )
        })}
      </div>
    </figure>
  )
})

interface FeatureVectorPanelProps {
  readonly vector: HandVector | null
}

/** Visualización del vector de la mano: 63 landmarks normalizados + 29 características invariantes. */
export function FeatureVectorPanel({ vector }: FeatureVectorPanelProps) {
  return (
    <section className="vector-panel" aria-labelledby="vector-title" data-testid="vector-panel">
      <div className="row row--between">
        <h3 id="vector-title" className="section-title">
          <Activity size={16} aria-hidden="true" /> Vectorización de la mano
        </h3>
        <span className="vector-panel__legend subtle">
          <span className="legend-swatch legend-swatch--pos" aria-hidden="true" /> positivo
          <span className="legend-swatch legend-swatch--neg" aria-hidden="true" /> negativo
        </span>
      </div>
      {vector ? (
        <>
          <Bars
            values={vector.normalized}
            range={1.6}
            labelOf={landmarkLabel}
            caption="Landmarks normalizados (21 × xyz, marco de la mano)"
            testId="vector-landmarks"
          />
          <Bars
            values={vector.features}
            range={1.2}
            labelOf={featureLabel}
            caption="Características invariantes (ángulos, distancias, orientación)"
            testId="vector-features"
          />
        </>
      ) : (
        <EmptyState
          compact
          icon={Activity}
          title="Sin mano detectada"
          description="Muestra una mano a la cámara para ver su vector numérico."
        />
      )}
    </section>
  )
}
