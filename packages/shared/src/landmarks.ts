import type { Vec3 } from "./geometry"

/** Índices de los 21 landmarks de MediaPipe Hands. */
export const LM = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const

export const LANDMARK_COUNT = 21

export type FingerName = "thumb" | "index" | "middle" | "ring" | "pinky"
export const FINGERS: readonly FingerName[] = ["thumb", "index", "middle", "ring", "pinky"]

/** Cadena de índices por dedo: [base, j1, j2, punta]. */
export const FINGER_CHAINS: Record<FingerName, readonly [number, number, number, number]> = {
  thumb: [LM.THUMB_CMC, LM.THUMB_MCP, LM.THUMB_IP, LM.THUMB_TIP],
  index: [LM.INDEX_MCP, LM.INDEX_PIP, LM.INDEX_DIP, LM.INDEX_TIP],
  middle: [LM.MIDDLE_MCP, LM.MIDDLE_PIP, LM.MIDDLE_DIP, LM.MIDDLE_TIP],
  ring: [LM.RING_MCP, LM.RING_PIP, LM.RING_DIP, LM.RING_TIP],
  pinky: [LM.PINKY_MCP, LM.PINKY_PIP, LM.PINKY_DIP, LM.PINKY_TIP],
}

/** Conexiones para dibujar el esqueleto de la mano. */
export const HAND_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
]

export type Handedness = "Left" | "Right"

/** Una mano detectada en un frame (coordenadas normalizadas de imagen, y hacia abajo). */
export interface HandObservation {
  readonly handedness: Handedness
  readonly landmarks: readonly Vec3[]
  readonly score?: number
}

/** Puntos de referencia del cuerpo (PoseLandmarker) para ubicar la mano respecto a la cara/pecho. */
export interface BodyAnchors {
  readonly nose: Vec3
  readonly leftShoulder: Vec3
  readonly rightShoulder: Vec3
}

/** Un frame de captura: manos + anclas corporales opcionales + marca de tiempo (ms). */
export interface CaptureFrame {
  readonly t: number
  readonly hands: readonly HandObservation[]
  readonly anchors?: BodyAnchors
}

export const isValidHand = (landmarks: readonly Vec3[]): boolean =>
  landmarks.length === LANDMARK_COUNT && landmarks.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))
