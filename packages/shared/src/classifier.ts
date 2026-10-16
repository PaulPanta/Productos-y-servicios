import { ALL_SHAPES, STATIC_LETTERS } from "./alphabet"
import { extractFeatures, weightedDistance } from "./features"
import { type HandShape, synthesizeHandImage } from "./handshapes"

/** Ejemplo etiquetado en el espacio de características. */
export interface FeatureSample {
  readonly label: string
  readonly features: readonly number[]
  readonly source: "template" | "user"
}

export interface Prediction {
  readonly label: string
  readonly score: number
}

export interface ClassificationResult {
  /** `null` cuando la mano no se parece lo suficiente a ninguna clase conocida. */
  readonly label: string | null
  readonly confidence: number
  readonly distance: number
  readonly topK: readonly Prediction[]
}

const VARIATIONS = [
  { tilt: 0, pitch: 0, roll: 0 },
  { tilt: 12, pitch: 0, roll: 0 },
  { tilt: -12, pitch: 0, roll: 0 },
  { tilt: 0, pitch: 18, roll: 0 },
  { tilt: 0, pitch: -18, roll: 0 },
  { tilt: 0, pitch: 0, roll: 25 },
  { tilt: 0, pitch: 0, roll: -25 },
  { tilt: 8, pitch: 10, roll: -15 },
]

/** Genera muestras sintéticas (con pequeñas variaciones de orientación y espejo) para una forma. */
export const templateSamplesFor = (label: string, shape: HandShape): FeatureSample[] =>
  VARIATIONS.flatMap((rotation) =>
    [false, true].map((mirror) => ({
      label,
      source: "template" as const,
      features: extractFeatures(synthesizeHandImage(shape, { wrist: { x: 0.5, y: 0.7 }, size: 0.15, mirror, rotation })),
    })),
  )

/** Plantillas del alfabeto estático (letras sin movimiento). */
export const letterTemplates = (): FeatureSample[] => STATIC_LETTERS.flatMap((l) => templateSamplesFor(l.letter, l.shape))

/** Plantillas de todas las configuraciones manuales (letras + formas de palabras). */
export const shapeTemplates = (): FeatureSample[] => Object.entries(ALL_SHAPES).flatMap(([id, s]) => templateSamplesFor(id, s))

export interface KnnOptions {
  readonly k?: number
  /** Distancia a partir de la cual se considera "desconocido". */
  readonly rejectDistance?: number
  /** Temperatura del softmax de confianza. */
  readonly temperature?: number
  /** Las muestras de usuario pesan más que las plantillas sintéticas. */
  readonly userBoost?: number
}

/**
 * k-NN ponderado: cada vecino vota con peso exp(-d/τ); las muestras capturadas por la
 * persona usuaria (calibración) reciben un refuerzo.
 */
export const classify = (
  features: readonly number[],
  samples: readonly FeatureSample[],
  options: KnnOptions = {},
): ClassificationResult => {
  const { k = 7, rejectDistance = 1.1, temperature = 0.12, userBoost = 8 } = options
  if (samples.length === 0) return { label: null, confidence: 0, distance: Number.POSITIVE_INFINITY, topK: [] }

  const neighbours = samples
    .map((s) => ({ s, d: weightedDistance(features, s.features) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)

  const votes = new Map<string, number>()
  for (const { s, d } of neighbours) {
    const w = Math.exp(-d / temperature) * (s.source === "user" ? userBoost : 1)
    votes.set(s.label, (votes.get(s.label) ?? 0) + w)
  }
  const total = [...votes.values()].reduce((a, b) => a + b, 0) || 1
  const topK = [...votes.entries()].map(([label, w]) => ({ label, score: w / total })).sort((a, b) => b.score - a.score)

  const best = topK[0]
  const nearest = neighbours[0]?.d ?? Number.POSITIVE_INFINITY
  if (!best || nearest > rejectDistance) return { label: null, confidence: 0, distance: nearest, topK }
  // La confianza combina el consenso del voto con la cercanía absoluta.
  const proximity = Math.max(0, 1 - nearest / rejectDistance)
  return { label: best.label, confidence: best.score * (0.5 + 0.5 * proximity), distance: nearest, topK }
}
