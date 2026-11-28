import {
  type CaptureFrame,
  type FeatureSample,
  isValidHand,
  recognizeSequence,
  type SequenceCandidate,
  shapeTemplates,
} from "@senas/shared"

let templates: FeatureSample[] | null = null
/** Plantillas de todas las configuraciones manuales (letras y formas de palabra); se generan una sola vez. */
const getShapeTemplates = (): FeatureSample[] => {
  templates ??= shapeTemplates()
  return templates
}

/** Igual que el servidor: descarta manos inválidas y los frames que se quedan sin manos. */
export const sanitizeFrames = (frames: readonly CaptureFrame[]): CaptureFrame[] =>
  frames.map((f) => ({ ...f, hands: f.hands.filter((h) => isValidHand(h.landmarks)) })).filter((f) => f.hands.length > 0)

export interface LocalRecognition {
  readonly best: SequenceCandidate | null
  readonly candidates: readonly SequenceCandidate[]
}

/**
 * Reconoce un segmento completo (letras estáticas y palabras del léxico) en el navegador, con el mismo
 * reconocedor que usa el servidor. Es el respaldo cuando el backend no responde: sin él solo se podría
 * clasificar la última mano como letra y las palabras nunca se reconocerían.
 * Devuelve `null` si el segmento no tiene ninguna mano válida.
 */
export const recognizeSegmentLocally = (frames: readonly CaptureFrame[]): LocalRecognition | null => {
  const clean = sanitizeFrames(frames)
  if (clean.length === 0) return null
  const { best, candidates } = recognizeSequence(clean, { shapeSamples: getShapeTemplates() })
  return { best, candidates }
}
