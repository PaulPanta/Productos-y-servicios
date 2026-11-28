import { ALL_SHAPES, type BodyAnchors, type CaptureFrame, LM, synthesizeHandImage } from "@senas/shared"

/** Utilidades de prueba: secuencias sintéticas de landmarks (no se importan desde código de la app). */

export const ANCHORS: BodyAnchors = {
  nose: { x: 0.5, y: 0.3, z: 0 },
  leftShoulder: { x: 0.35, y: 0.5, z: 0 },
  rightShoulder: { x: 0.65, y: 0.5, z: 0 },
}

const center = (lm: readonly { x: number; y: number }[]) => ({
  x: ((lm[LM.WRIST]?.x ?? 0) + (lm[LM.MIDDLE_MCP]?.x ?? 0)) / 2,
  y: ((lm[LM.WRIST]?.y ?? 0) + (lm[LM.MIDDLE_MCP]?.y ?? 0)) / 2,
})

/** Secuencia de 24 frames: la mano se centra en `at` y se desplaza según `path(t)`, con t ∈ [0, 1]. */
export const sequence = (shapeId: string, at: { x: number; y: number }, path: (t: number) => { x: number; y: number }): CaptureFrame[] => {
  const shape = ALL_SHAPES[shapeId]
  if (!shape) throw new Error(`forma desconocida: ${shapeId}`)
  const c0 = center(synthesizeHandImage(shape, { wrist: { x: 0.5, y: 0.5 }, size: 0.15 }))
  return Array.from({ length: 24 }, (_, i) => {
    const p = path(i / 23)
    const wrist = { x: 0.5 + (at.x - c0.x) + p.x, y: 0.5 + (at.y - c0.y) + p.y }
    return {
      t: i * 50,
      hands: [{ handedness: "Right" as const, landmarks: synthesizeHandImage(shape, { wrist, size: 0.15 }) }],
      anchors: ANCHORS,
    }
  })
}

/** UNIVERSIDAD en LSP (según el léxico): forma U junto a la frente, en círculo. */
export const universidadFrames = (): CaptureFrame[] =>
  sequence("U", { x: 0.5, y: 0.08 }, (t) => ({ x: 0.1 * Math.cos(t * 2 * Math.PI) - 0.1, y: 0.1 * Math.sin(t * 2 * Math.PI) }))

/** Letra L sostenida frente al pecho. */
export const letraLFrames = (): CaptureFrame[] => sequence("L", { x: 0.5, y: 0.54 }, () => ({ x: 0, y: 0 }))
