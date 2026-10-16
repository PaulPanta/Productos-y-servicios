import type { BodyAnchors, CaptureFrame, Handedness, HandObservation, Vec3 } from "@senas/shared"

interface RawLandmark {
  readonly x: number
  readonly y: number
  readonly z: number
}
interface RawCategory {
  readonly categoryName: string
  readonly score: number
}

const round = (v: number) => Math.round(v * 10000) / 10000
const toVec = (p: RawLandmark): Vec3 => ({ x: round(p.x), y: round(p.y), z: round(p.z) })

/**
 * Convierte la salida de MediaPipe a `CaptureFrame` del contrato compartido.
 * Índices de pose: 0 nariz, 11 hombro izquierdo, 12 hombro derecho.
 */
export const toCaptureFrame = (
  t: number,
  hands: { landmarks: readonly (readonly RawLandmark[])[]; handedness: readonly (readonly RawCategory[])[] },
  pose?: { landmarks: readonly (readonly RawLandmark[])[] } | null,
): CaptureFrame => {
  const observations: HandObservation[] = hands.landmarks.map((lm, i) => {
    const cat = hands.handedness[i]?.[0]
    const handedness: Handedness = cat?.categoryName === "Left" ? "Left" : "Right"
    return { handedness, landmarks: lm.map(toVec), score: cat ? round(cat.score) : undefined }
  })
  const body = pose?.landmarks[0]
  const nose = body?.[0]
  const ls = body?.[11]
  const rs = body?.[12]
  const anchors: BodyAnchors | undefined =
    nose && ls && rs ? { nose: toVec(nose), leftShoulder: toVec(ls), rightShoulder: toVec(rs) } : undefined
  return anchors ? { t: Math.round(t), hands: observations, anchors } : { t: Math.round(t), hands: observations }
}
