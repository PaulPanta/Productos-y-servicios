import type { Vec3 } from "@senas/shared"
import type { Point } from "./math"

export interface ProjectedPoint extends Point {
  /** Profundidad: mayor = más cerca de quien observa. */
  readonly depth: number
}

export interface ProjectOptions {
  /** Dónde ubicar el centro de la mano (punto medio muñeca–MCP medio) en pantalla. */
  readonly center: Point
  /** Píxeles por unidad de palma. */
  readonly size: number
  /** Refleja el eje x (mano izquierda / débil). */
  readonly mirror?: boolean
  /** Ángulo de cámara en grados: giro horizontal (yaw) y vertical (pitch). */
  readonly view?: { readonly yaw?: number; readonly pitch?: number }
}

const rad = (d: number) => (d * Math.PI) / 180

/**
 * Proyección ortográfica del marco de la mano (x hacia el índice, y hacia los dedos, z lado palma)
 * a pantalla (x a la derecha, y hacia abajo). La palma (+z) mira a la cámara.
 */
export const projectHand = (points: readonly Vec3[], options: ProjectOptions): ProjectedPoint[] => {
  const { center, size, mirror = false, view } = options
  const yaw = rad(view?.yaw ?? 0)
  const pitch = rad(view?.pitch ?? 0)
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cp = Math.cos(pitch)
  const sp = Math.sin(pitch)

  const raw = points.map((p) => {
    const x0 = mirror ? -p.x : p.x
    // yaw: rotación alrededor del eje vertical
    const x1 = x0 * cy + p.z * sy
    const z1 = -x0 * sy + p.z * cy
    // pitch: rotación alrededor del eje horizontal
    const y2 = p.y * cp - z1 * sp
    const z2 = p.y * sp + z1 * cp
    return { x: x1 * size, y: -y2 * size, depth: z2 }
  })

  const wrist = raw[0] ?? { x: 0, y: 0 }
  const mcp = raw[9] ?? wrist
  const offX = center.x - (wrist.x + mcp.x) / 2
  const offY = center.y - (wrist.y + mcp.y) / 2
  return raw.map((p) => ({ x: p.x + offX, y: p.y + offY, depth: p.depth }))
}

/** Caja envolvente de puntos 2D (útil para encuadrar glifos). */
export const boundsOf = (points: readonly Point[]) => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY }
}

/** Cadenas de dibujo por dedo y el contorno de la palma. */
export const FINGER_PATHS: readonly (readonly number[])[] = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
]
export const PALM_OUTLINE: readonly number[] = [0, 1, 5, 9, 13, 17]

export interface HandDrawPart {
  readonly kind: "palm" | "finger"
  readonly indices: readonly number[]
  readonly depth: number
}

/** Partes de la mano ordenadas de atrás hacia adelante (algoritmo del pintor). */
export const handDrawOrder = (points: readonly ProjectedPoint[]): HandDrawPart[] => {
  const meanDepth = (idx: readonly number[]) => idx.reduce((s, i) => s + (points[i]?.depth ?? 0), 0) / idx.length
  const parts: HandDrawPart[] = [
    { kind: "palm", indices: PALM_OUTLINE, depth: meanDepth(PALM_OUTLINE) },
    ...FINGER_PATHS.map((idx) => ({ kind: "finger" as const, indices: idx, depth: meanDepth(idx.slice(1)) })),
  ]
  return parts.sort((a, b) => a.depth - b.depth)
}
