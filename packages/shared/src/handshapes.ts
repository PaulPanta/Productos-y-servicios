import { add, cross, deg, normalize, rotateAround, scale, type Vec3, vec } from "./geometry"

/**
 * Modelo paramétrico de la mano.
 *
 * Marco de la mano: origen en la muñeca, +y hacia los dedos, +x hacia el lado del índice,
 * +z hacia el lado de la palma. Las longitudes se expresan en "palmas" (muñeca → MCP medio ≈ 1).
 * El mismo modelo alimenta al avatar (render) y a las plantillas del clasificador.
 */

/** Pose de un dedo largo. Ángulos de flexión en grados (0 = extendido). */
export interface FingerPose {
  readonly mcp: number
  readonly pip: number
  readonly dip?: number
  /** Abducción lateral en grados (+ hacia el índice). */
  readonly spread?: number
}

/** Pose del pulgar, parámetros normalizados 0..1. */
export interface ThumbPose {
  /** 0 = pegado al índice apuntando arriba, 1 = en "L" apuntando al lado. */
  readonly abduct: number
  /** 0 = en el plano de la palma, 1 = cruzado por delante de la palma. */
  readonly oppose: number
  /** Flexión de las articulaciones MCP/IP. */
  readonly flex: number
}

/** Orientación de la mano en grados: tilt (plano de la imagen), pitch (hacia la cámara), roll (giro de la palma). */
export interface HandRotation {
  readonly tilt?: number
  readonly pitch?: number
  readonly roll?: number
}

export interface HandShape {
  readonly id: string
  readonly label: string
  readonly fingers: {
    readonly index: FingerPose
    readonly middle: FingerPose
    readonly ring: FingerPose
    readonly pinky: FingerPose
  }
  readonly thumb: ThumbPose
  readonly rotation?: HandRotation
}

type LongFinger = "index" | "middle" | "ring" | "pinky"

const MCP_BASE: Record<LongFinger, Vec3> = {
  index: vec(0.34, 0.95, 0),
  middle: vec(0.08, 1.0, 0),
  ring: vec(-0.17, 0.95, 0),
  pinky: vec(-0.4, 0.84, 0),
}

const BONES: Record<LongFinger, readonly [number, number, number]> = {
  index: [0.45, 0.27, 0.22],
  middle: [0.5, 0.3, 0.23],
  ring: [0.47, 0.28, 0.22],
  pinky: [0.37, 0.21, 0.19],
}

const DEFAULT_SPREAD: Record<LongFinger, number> = { index: 3, middle: 0, ring: -3, pinky: -8 }

const THUMB_CMC = vec(0.28, 0.22, 0.06)
const THUMB_BONES = [0.38, 0.3, 0.26] as const
const Z = vec(0, 0, 1)

const fingerChain = (finger: LongFinger, pose: FingerPose): Vec3[] => {
  const spread = deg(DEFAULT_SPREAD[finger] + (pose.spread ?? 0))
  const baseDir = rotateAround(vec(0, 1, 0), Z, -spread)
  const axis = normalize(cross(baseDir, Z))
  // La flexión gira la dirección del dedo hacia +z (palma) alrededor del eje baseDir × z.
  const angles = [pose.mcp, pose.mcp + pose.pip, pose.mcp + pose.pip + (pose.dip ?? pose.pip * 0.7)]
  const [b0, b1, b2] = BONES[finger]
  const lengths = [b0, b1, b2]
  const points: Vec3[] = [MCP_BASE[finger]]
  let current = MCP_BASE[finger]
  for (let i = 0; i < 3; i++) {
    const dir = rotateAround(baseDir, axis, deg(angles[i] ?? 0))
    current = add(current, scale(dir, lengths[i] ?? 0))
    points.push(current)
  }
  return points
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const thumbChain = (pose: ThumbPose): Vec3[] => {
  const alongside = normalize(vec(0.2, 1, 0.15))
  const sideways = normalize(vec(1, 0.25, 0.05))
  const across = normalize(vec(-0.55, 0.55, 0.65))
  const planar = normalize(
    vec(lerp(alongside.x, sideways.x, pose.abduct), lerp(alongside.y, sideways.y, pose.abduct), lerp(alongside.z, sideways.z, pose.abduct)),
  )
  const dir0 = normalize(
    vec(lerp(planar.x, across.x, pose.oppose), lerp(planar.y, across.y, pose.oppose), lerp(planar.z, across.z, pose.oppose)),
  )
  const bendTarget = normalize(vec(-1, -0.2, 0.7))
  const axis = normalize(cross(dir0, bendTarget))
  const angles = [0, pose.flex * 50, pose.flex * 120]
  const points: Vec3[] = [THUMB_CMC]
  let current = THUMB_CMC
  for (let i = 0; i < 3; i++) {
    const dir = rotateAround(dir0, axis, deg(angles[i] ?? 0))
    current = add(current, scale(dir, THUMB_BONES[i] ?? 0))
    points.push(current)
  }
  return points
}

const applyRotation = (p: Vec3, rotation: HandRotation | undefined): Vec3 => {
  if (!rotation) return p
  let r = p
  if (rotation.roll) r = rotateAround(r, vec(0, 1, 0), deg(rotation.roll))
  if (rotation.pitch) r = rotateAround(r, vec(1, 0, 0), deg(rotation.pitch))
  if (rotation.tilt) r = rotateAround(r, Z, deg(rotation.tilt))
  return r
}

/** Genera los 21 puntos 3D de una configuración manual en el marco de la mano. */
export const synthesizeHandFrame = (shape: HandShape, extraRotation?: HandRotation): Vec3[] => {
  const points: Vec3[] = new Array(21)
  points[0] = vec(0, 0, 0)
  thumbChain(shape.thumb).forEach((p, i) => {
    points[1 + i] = p
  })
  ;(["index", "middle", "ring", "pinky"] as const).forEach((finger, f) => {
    fingerChain(finger, shape.fingers[finger]).forEach((p, i) => {
      points[5 + f * 4 + i] = p
    })
  })
  return points.map((p) => applyRotation(applyRotation(p, shape.rotation), extraRotation))
}

export interface ImagePlacement {
  /** Posición de la muñeca en coordenadas normalizadas de imagen. */
  readonly wrist: { readonly x: number; readonly y: number }
  /** Tamaño de la palma en unidades de imagen. */
  readonly size: number
  /** Mano izquierda: refleja el eje x. */
  readonly mirror?: boolean
  readonly rotation?: HandRotation
}

/**
 * Proyecta una configuración manual a coordenadas de imagen estilo MediaPipe
 * (x a la derecha, y hacia abajo, z negativo hacia la cámara).
 */
export const synthesizeHandImage = (shape: HandShape, placement: ImagePlacement): Vec3[] =>
  synthesizeHandFrame(shape, placement.rotation).map((p) =>
    vec(
      placement.wrist.x + (placement.mirror ? -p.x : p.x) * placement.size,
      placement.wrist.y - p.y * placement.size,
      -p.z * placement.size,
    ),
  )

// ---------------------------------------------------------------------------
// Poses de referencia
// ---------------------------------------------------------------------------

export const EXT: FingerPose = { mcp: 0, pip: 0, dip: 0 }
// Calibrado con landmarks reales de MediaPipe (fotos de referencia): la flexión MCP aparente
// de un dedo cerrado es menor que la anatómica porque la profundidad z se comprime.
export const CURLED: FingerPose = { mcp: 60, pip: 115, dip: 50 }
export const BENT_FLAT: FingerPose = { mcp: 85, pip: 5, dip: 0 }
export const HOOK: FingerPose = { mcp: 15, pip: 90, dip: 60 }
export const C_CURVE: FingerPose = { mcp: 35, pip: 45, dip: 25 }
export const O_CURVE: FingerPose = { mcp: 50, pip: 65, dip: 40 }

export const THUMB_ALONGSIDE: ThumbPose = { abduct: 0, oppose: 0, flex: 0 }
export const THUMB_ACROSS: ThumbPose = { abduct: 0, oppose: 0.15, flex: 0.7 }
export const THUMB_FOLDED: ThumbPose = { abduct: 0, oppose: 0.3, flex: 0.8 }
export const THUMB_OUT: ThumbPose = { abduct: 1, oppose: 0, flex: 0 }
export const THUMB_PINCH: ThumbPose = { abduct: 0.4, oppose: 0.65, flex: 0.3 }

export const allFingers = (pose: FingerPose) => ({ index: pose, middle: pose, ring: pose, pinky: pose })
