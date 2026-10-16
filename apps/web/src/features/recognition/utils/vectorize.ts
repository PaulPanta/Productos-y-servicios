import {
  type ClassificationResult,
  classify,
  extractFeatures,
  type FeatureSample,
  type HandObservation,
  isValidHand,
  letterTemplates,
  normalizeLandmarks,
} from "@senas/shared"

let templates: FeatureSample[] | null = null
/** Plantillas del alfabeto estático (se generan una sola vez, perezosamente). */
export const getLetterTemplates = (): FeatureSample[] => {
  templates ??= letterTemplates()
  return templates
}

export interface HandVector {
  /** 63 valores (21 × xyz) en el marco de la mano. */
  readonly normalized: number[]
  /** 29 características invariantes. */
  readonly features: number[]
}

export const vectorizeHand = (hand: HandObservation): HandVector | null => {
  if (!isValidHand(hand.landmarks)) return null
  return { normalized: normalizeLandmarks(hand.landmarks), features: extractFeatures(hand.landmarks) }
}

/** Predicción instantánea de letra en el navegador (k-NN sobre plantillas sintéticas). */
export const predictLetter = (features: readonly number[]): ClassificationResult => classify(features, getLetterTemplates())
