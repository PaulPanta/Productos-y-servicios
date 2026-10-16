import { angleBetween, cross, distance, dot, normalize, scale, sub, type Vec3, vec } from "./geometry"
import { FINGER_CHAINS, type FingerName, LM } from "./landmarks"

/**
 * Vectorización de una mano.
 *
 * 1. `normalizeLandmarks`: 63 valores (21 × xyz) trasladados a la muñeca, escalados por el
 *    tamaño de la palma y rotados al marco de la mano. Es la "huella" que se visualiza en la UI.
 * 2. `extractFeatures`: vector compacto e invariante a espejo (mano izquierda/derecha), escala y
 *    posición, usado por el clasificador: ángulos de flexión, distancias entre puntas, aperturas
 *    y orientación global.
 */

export const FEATURE_NAMES: readonly string[] = [
  "thumb.mcp",
  "thumb.ip",
  "index.mcp",
  "index.pip",
  "middle.mcp",
  "middle.pip",
  "ring.mcp",
  "ring.pip",
  "pinky.mcp",
  "pinky.pip",
  "d.thumb-index",
  "d.thumb-middle",
  "d.thumb-ring",
  "d.thumb-pinky",
  "d.thumbtip-indexMCP",
  "d.thumbtip-middleMCP",
  "d.thumbtip-pinkyMCP",
  "d.thumbtip-indexPIP",
  "d.index-middle",
  "d.middle-ring",
  "d.ring-pinky",
  "spread.index-middle",
  "spread.middle-ring",
  "spread.ring-pinky",
  "orient.up.x",
  "orient.up.y",
  "orient.index.x",
  "orient.index.y",
  "orient.palm.z",
]

export const FEATURE_SIZE = FEATURE_NAMES.length

/** Pesos por grupo de características para la distancia del clasificador. */
export const FEATURE_WEIGHTS: readonly number[] = FEATURE_NAMES.map((n) => {
  if (n.startsWith("orient.")) return 1.6
  if (n.startsWith("spread.")) return 3
  if (n.startsWith("d.")) return 1.0
  return 1.4
})

export const palmSize = (lm: readonly Vec3[]): number => distance(at(lm, LM.WRIST), at(lm, LM.MIDDLE_MCP))

const at = (lm: readonly Vec3[], i: number): Vec3 => lm[i] ?? vec(0, 0, 0)

/** Base ortonormal del marco de la mano expresada en coordenadas de imagen. */
export const handBasis = (lm: readonly Vec3[]) => {
  const wrist = at(lm, LM.WRIST)
  const up = normalize(sub(at(lm, LM.MIDDLE_MCP), wrist))
  const acrossRaw = sub(at(lm, LM.INDEX_MCP), at(lm, LM.PINKY_MCP))
  const across = normalize(sub(acrossRaw, scale(up, dot(acrossRaw, up))))
  const normal = normalize(cross(across, up))
  return { origin: wrist, up, across, normal }
}

/** 63 valores normalizados (marco de la mano, escala de palma). */
export const normalizeLandmarks = (lm: readonly Vec3[]): number[] => {
  const { origin, up, across, normal } = handBasis(lm)
  const s = palmSize(lm) || 1
  const out: number[] = []
  for (const p of lm) {
    const d = sub(p, origin)
    out.push(dot(d, across) / s, dot(d, up) / s, dot(d, normal) / s)
  }
  return out
}

const flexion = (lm: readonly Vec3[], finger: FingerName): [number, number] => {
  const [a, b, c, d] = FINGER_CHAINS[finger]
  const base = sub(at(lm, a), at(lm, LM.WRIST))
  const s1 = sub(at(lm, b), at(lm, a))
  const s2 = sub(at(lm, c), at(lm, b))
  const s3 = sub(at(lm, d), at(lm, c))
  return [angleBetween(base, s1) / Math.PI, (angleBetween(s1, s2) + angleBetween(s2, s3)) / Math.PI]
}

/** Vector de características invariante (tamaño FEATURE_SIZE). */
export const extractFeatures = (lm: readonly Vec3[]): number[] => {
  const s = palmSize(lm) || 1
  const d = (i: number, j: number) => distance(at(lm, i), at(lm, j)) / s
  const dir = (i: number, j: number) => normalize(sub(at(lm, j), at(lm, i)))
  const { up, normal } = handBasis(lm)
  const indexDir = dir(LM.INDEX_MCP, LM.INDEX_TIP)
  const spread = (f1: FingerName, f2: FingerName) =>
    angleBetween(dir(FINGER_CHAINS[f1][0], FINGER_CHAINS[f1][1]), dir(FINGER_CHAINS[f2][0], FINGER_CHAINS[f2][1])) / Math.PI

  return [
    ...flexion(lm, "thumb"),
    ...flexion(lm, "index"),
    ...flexion(lm, "middle"),
    ...flexion(lm, "ring"),
    ...flexion(lm, "pinky"),
    d(LM.THUMB_TIP, LM.INDEX_TIP),
    d(LM.THUMB_TIP, LM.MIDDLE_TIP),
    d(LM.THUMB_TIP, LM.RING_TIP),
    d(LM.THUMB_TIP, LM.PINKY_TIP),
    d(LM.THUMB_TIP, LM.INDEX_MCP),
    d(LM.THUMB_TIP, LM.MIDDLE_MCP),
    d(LM.THUMB_TIP, LM.PINKY_MCP),
    d(LM.THUMB_TIP, LM.INDEX_PIP),
    d(LM.INDEX_TIP, LM.MIDDLE_TIP),
    d(LM.MIDDLE_TIP, LM.RING_TIP),
    d(LM.RING_TIP, LM.PINKY_TIP),
    spread("index", "middle"),
    spread("middle", "ring"),
    spread("ring", "pinky"),
    // Orientación en el plano de imagen: |x| hace la característica invariante a espejo.
    Math.abs(up.x),
    -up.y,
    Math.abs(indexDir.x),
    -indexDir.y,
    Math.abs(normal.z),
  ]
}

export const weightedDistance = (a: readonly number[], b: readonly number[], weights: readonly number[] = FEATURE_WEIGHTS): number => {
  let sum = 0
  const n = Math.min(a.length, b.length)
  for (let i = 0; i < n; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    sum += (weights[i] ?? 1) * diff * diff
  }
  return Math.sqrt(sum)
}
