import { ALL_SHAPES, getLetter } from "./alphabet"
import { classify, type FeatureSample } from "./classifier"
import { extractFeatures, palmSize, weightedDistance } from "./features"
import { synthesizeHandImage } from "./handshapes"
import { type CaptureFrame, type HandObservation, LM } from "./landmarks"
import { LEXICON, type LexiconSign, type SignLocation, type SignMotion } from "./lexicon"

const canonical = new Map<string, number[]>()
const canonicalFeatures = (id: string): number[] | undefined => {
  const shape = ALL_SHAPES[id]
  if (!shape) return undefined
  let f = canonical.get(id)
  if (!f) {
    f = extractFeatures(synthesizeHandImage(shape, { wrist: { x: 0.5, y: 0.6 }, size: 0.15 }))
    canonical.set(id, f)
  }
  return f
}

/** Similitud 0..1 entre dos configuraciones manuales (1 = misma forma o formas equivalentes). */
export const shapeAffinity = (a: string, b: string): number => {
  if (a === b) return 1
  const fa = canonicalFeatures(a)
  const fb = canonicalFeatures(b)
  if (!fa || !fb) return 0
  return Math.exp(-weightedDistance(fa, fb) / 0.12)
}

/**
 * Reconocimiento de señas a partir de una secuencia de frames.
 * Se extraen los parámetros formacionales (configuración, ubicación, movimiento) y se comparan
 * con el léxico. También admite secuencias grabadas por la persona usuaria (DTW).
 */

export interface SequenceAnalysis {
  readonly frames: number
  readonly durationMs: number
  readonly dominantShape: string | null
  readonly shapeConfidence: number
  readonly location: SignLocation
  readonly motion: SignMotion
  readonly handsUsed: 1 | 2
  /** Distribución de configuraciones manuales observadas (suma ≈ 1). */
  readonly shapeDistribution: Readonly<Record<string, number>>
}

export interface SequenceCandidate {
  readonly kind: "letter" | "word"
  readonly label: string
  readonly score: number
}

export interface SequenceResult {
  readonly analysis: SequenceAnalysis
  readonly best: SequenceCandidate | null
  readonly candidates: readonly SequenceCandidate[]
}

/** Secuencia grabada por la persona usuaria: vector de características por frame. */
export interface SequenceSample {
  readonly label: string
  readonly kind: "letter" | "word"
  readonly features: readonly (readonly number[])[]
}

const pickDominant = (frames: readonly CaptureFrame[]): HandObservation[] => {
  const counts = { Left: 0, Right: 0 }
  for (const f of frames) for (const h of f.hands) counts[h.handedness]++
  const side = counts.Right >= counts.Left ? "Right" : "Left"
  return frames.flatMap((f) => {
    const hand = f.hands.find((h) => h.handedness === side) ?? f.hands[0]
    return hand ? [hand] : []
  })
}

const center = (h: HandObservation) => {
  const w = h.landmarks[LM.WRIST]
  const m = h.landmarks[LM.MIDDLE_MCP]
  return { x: ((w?.x ?? 0) + (m?.x ?? 0)) / 2, y: ((w?.y ?? 0) + (m?.y ?? 0)) / 2 }
}

/** Ubicación de la mano respecto a nariz y hombros (o al encuadre si no hay pose). */
export const locate = (frames: readonly CaptureFrame[], hands: readonly HandObservation[]): SignLocation => {
  if (hands.length === 0) return "neutral"
  const cs = hands.map(center)
  const cx = cs.reduce((a, c) => a + c.x, 0) / cs.length
  const cy = cs.reduce((a, c) => a + c.y, 0) / cs.length
  const anchors = frames.find((f) => f.anchors)?.anchors
  if (!anchors) {
    if (cy < 0.25) return "forehead"
    if (cy < 0.4) return "mouth"
    if (cy < 0.6) return "chest"
    return "neutral"
  }
  const shoulderY = (anchors.leftShoulder.y + anchors.rightShoulder.y) / 2
  const shoulderW = Math.abs(anchors.leftShoulder.x - anchors.rightShoulder.x) || 0.3
  const rel = (cy - anchors.nose.y) / (shoulderY - anchors.nose.y || 0.15)
  const side = Math.abs(cx - anchors.nose.x) / shoulderW
  if (rel < -0.9) return "forehead"
  if (rel < -0.35) return side > 0.35 ? "cheek" : "eyes"
  if (rel < 0.25) return side > 0.35 ? "cheek" : "mouth"
  if (rel < 0.7) return side > 0.55 ? "shoulder" : "chin"
  if (rel < 1.9) return "chest"
  if (rel < 3) return "neutral"
  return "waist"
}

/** Clasifica el movimiento de la trayectoria de la mano dominante. */
export const detectMotion = (hands: readonly HandObservation[]): SignMotion => {
  if (hands.length < 3) return "none"
  const cs = hands.map(center)
  const size = hands.map((h) => palmSize(h.landmarks))
  const ref = size.reduce((a, b) => a + b, 0) / size.length || 0.1
  const first = cs[0]
  const last = cs[cs.length - 1]
  if (!first || !last) return "none"
  const dx = (last.x - first.x) / ref
  const dy = (last.y - first.y) / ref
  let path = 0
  let reversalsX = 0
  let reversalsY = 0
  let prevSx = 0
  let prevSy = 0
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i - 1]
    const b = cs[i]
    if (!a || !b) continue
    const sx = (b.x - a.x) / ref
    const sy = (b.y - a.y) / ref
    path += Math.hypot(sx, sy)
    const sgx = Math.abs(sx) > 0.04 ? Math.sign(sx) : 0
    const sgy = Math.abs(sy) > 0.04 ? Math.sign(sy) : 0
    if (sgx !== 0 && prevSx !== 0 && sgx !== prevSx) reversalsX++
    if (sgy !== 0 && prevSy !== 0 && sgy !== prevSy) reversalsY++
    if (sgx !== 0) prevSx = sgx
    if (sgy !== 0) prevSy = sgy
  }
  const net = Math.hypot(dx, dy)
  const scaleChange = ((size[size.length - 1] ?? 0) - (size[0] ?? 0)) / ref

  if (path < 0.35) {
    if (scaleChange > 0.18) return "forward"
    if (scaleChange < -0.18) return "toward"
    return "none"
  }
  const oscX = reversalsX >= 3 || (reversalsX >= 2 && reversalsY === 0)
  const oscY = reversalsY >= 3 || (reversalsY >= 2 && reversalsX === 0)
  if (oscX && reversalsX >= reversalsY) return path > 2.2 ? "wave" : "shake"
  if (oscY) return "tap"
  // Trayectoria larga que vuelve cerca del inicio → círculo.
  if (path > 1.2 && net < path * 0.35) return "circle"
  if (oscX) return path > 2.2 ? "wave" : "shake"
  if (scaleChange > 0.2 && net < 0.6) return "forward"
  if (scaleChange < -0.2 && net < 0.6) return "toward"
  if (Math.abs(dx) > Math.abs(dy) * 1.5) return net > 0.6 && Math.abs(dy) > 0.35 ? "arc" : "side"
  return dy > 0 ? "down" : "up"
}

const LOCATION_GROUPS: Record<SignLocation, number> = {
  forehead: 0,
  eyes: 0.6,
  cheek: 1,
  mouth: 1.2,
  chin: 1.5,
  shoulder: 2,
  chest: 2.5,
  neutral: 3.3,
  waist: 4,
}

const locationSimilarity = (a: SignLocation, b: SignLocation) => Math.max(0, 1 - Math.abs(LOCATION_GROUPS[a] - LOCATION_GROUPS[b]) / 1.5)

const MOTION_FAMILY: Record<SignMotion, string> = {
  none: "still",
  wave: "osc",
  shake: "osc",
  tap: "rep",
  circle: "circle",
  forward: "depth",
  toward: "depth",
  down: "line",
  up: "line",
  side: "line",
  arc: "line",
}

const motionSimilarity = (a: SignMotion, b: SignMotion) => (a === b ? 1 : MOTION_FAMILY[a] === MOTION_FAMILY[b] ? 0.55 : 0)

/** Distancia DTW entre dos secuencias de vectores de características. */
export const dtwDistance = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]): number => {
  const n = a.length
  const m = b.length
  if (n === 0 || m === 0) return Number.POSITIVE_INFINITY
  const prev = new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY)
  const curr = new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY)
  prev[0] = 0
  const INF = Number.POSITIVE_INFINITY
  for (const ai of a) {
    curr[0] = INF
    for (let j = 1; j <= m; j++) {
      const cost = weightedDistance(ai, b[j - 1] ?? [])
      curr[j] = cost + Math.min(prev[j] ?? INF, curr[j - 1] ?? INF, prev[j - 1] ?? INF)
    }
    for (let j = 0; j <= m; j++) prev[j] = curr[j] ?? INF
  }
  return (prev[m] ?? INF) / (n + m)
}

export interface RecognizeSequenceOptions {
  readonly shapeSamples: readonly FeatureSample[]
  readonly userSequences?: readonly SequenceSample[]
  readonly lexicon?: readonly LexiconSign[]
}

export const analyzeSequence = (
  frames: readonly CaptureFrame[],
  shapeSamples: readonly FeatureSample[],
): SequenceAnalysis & { features: number[][] } => {
  const hands = pickDominant(frames)
  const features = hands.map((h) => extractFeatures(h.landmarks))
  const tally = new Map<string, number>()
  for (const f of features) {
    const r = classify(f, shapeSamples)
    if (r.label) tally.set(r.label, (tally.get(r.label) ?? 0) + r.confidence)
  }
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1])
  const top = ranked[0]
  const twoHands = frames.filter((f) => f.hands.length >= 2).length > frames.length / 2
  const t0 = frames[0]?.t ?? 0
  const t1 = frames[frames.length - 1]?.t ?? t0
  return {
    frames: frames.length,
    durationMs: t1 - t0,
    dominantShape: top?.[0] ?? null,
    shapeConfidence: top && features.length ? top[1] / features.length : 0,
    location: locate(frames, hands),
    motion: detectMotion(hands),
    handsUsed: twoHands ? 2 : 1,
    shapeDistribution: Object.fromEntries(ranked.map(([k, v]) => [k, features.length ? v / features.length : 0])),
    features,
  }
}

/** Peso máximo de una coincidencia por plantilla genérica de palabra. */
const WORD_TEMPLATE_WEIGHT = 0.9

/** Reconoce una seña (letra estática/dinámica o palabra del léxico) a partir de frames. */
export const recognizeSequence = (frames: readonly CaptureFrame[], options: RecognizeSequenceOptions): SequenceResult => {
  const { features, ...analysis } = analyzeSequence(frames, options.shapeSamples)
  const candidates: SequenceCandidate[] = []

  if (analysis.dominantShape) {
    const letter = getLetter(analysis.dominantShape)
    if (letter && (analysis.motion === "none" || analysis.motion === "tap")) {
      candidates.push({ kind: "letter", label: letter.letter, score: 0.55 + 0.4 * analysis.shapeConfidence })
    }
    const dist = Object.entries(analysis.shapeDistribution)
    for (const s of options.lexicon ?? LEXICON) {
      const shape = Math.min(1, dist.reduce((acc, [id, w]) => acc + w * shapeAffinity(id, s.dominant.shape), 0) + 0.3)
      if (shape < 0.6) continue
      // Jerarquía de confianza: muestras personales (DTW, hasta 0.99) > letras (hasta 0.95) >
      // plantillas genéricas de palabra (hasta 0.9), que son aproximaciones del léxico.
      const score =
        WORD_TEMPLATE_WEIGHT *
        (0.45 * shape +
          0.35 * motionSimilarity(analysis.motion, s.dominant.motion) +
          0.15 * locationSimilarity(analysis.location, s.dominant.location) +
          0.05 * ((s.weak ? 2 : 1) === analysis.handsUsed ? 1 : 0))
      candidates.push({ kind: "word", label: s.gloss, score })
    }
  }

  for (const seq of options.userSequences ?? []) {
    const d = dtwDistance(features, seq.features)
    const score = Math.exp(-d / 0.25)
    if (score > 0.3) candidates.push({ kind: seq.kind, label: seq.label, score: Math.min(0.99, score + 0.1) })
  }

  const byLabel = new Map<string, SequenceCandidate>()
  for (const c of candidates) {
    const prev = byLabel.get(c.label)
    if (!prev || prev.score < c.score) byLabel.set(c.label, c)
  }
  const sorted = [...byLabel.values()].sort((a, b) => b.score - a.score).slice(0, 5)
  const best = sorted[0] && sorted[0].score >= 0.45 ? sorted[0] : null
  return { analysis, best, candidates: sorted }
}
