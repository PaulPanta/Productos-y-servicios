import type { LetterMotion, SignMotion } from "@senas/shared"
import { easeInOut } from "./math"

export type AvatarMotion = SignMotion | LetterMotion

export interface MotionOffset {
  /** Desplazamiento en px (x positivo = hacia el exterior del lado dominante se expresa con signo negativo). */
  readonly dx: number
  readonly dy: number
  /** Cambio relativo de escala (profundidad aparente): +0.2 = 20% más cerca. */
  readonly ds: number
  /** Grados extra de inclinación y giro de la palma. */
  readonly tilt: number
  readonly roll: number
}

const ZERO: MotionOffset = { dx: 0, dy: 0, ds: 0, tilt: 0, roll: 0 }
const TAU = Math.PI * 2

/** Polilínea de la letra Z normalizada a ±12 px. */
const zigzag = (phase: number): { dx: number; dy: number } => {
  const pts = [
    [-12, -11],
    [12, -11],
    [-12, 11],
    [12, 11],
  ] as const
  const seg = Math.min(2, Math.floor(phase * 3))
  const local = phase * 3 - seg
  const a = pts[seg] ?? pts[0]
  const b = pts[seg + 1] ?? pts[3]
  return { dx: a[0] + (b[0] - a[0]) * local, dy: a[1] + (b[1] - a[1]) * local }
}

/**
 * Desplazamiento del movimiento para una fase 0..1 (desde la perspectiva del lado dominante, que
 * está a la izquierda de la pantalla: "hacia afuera" es -x). Para la mano débil se refleja `dx`.
 * Los movimientos cíclicos empiezan y terminan en 0 para que las transiciones sean suaves.
 */
export const motionOffset = (motion: AvatarMotion, phase: number): MotionOffset => {
  const p = Math.min(1, Math.max(0, phase))
  const e = easeInOut(p)
  switch (motion) {
    case "none":
      return ZERO
    case "wave":
      return { ...ZERO, dx: Math.sin(p * TAU * 2) * 10, tilt: Math.sin(p * TAU * 2) * 14 }
    case "tap": {
      const s = Math.abs(Math.sin(p * TAU))
      return { ...ZERO, dy: s * 7, ds: -s * 0.08 }
    }
    case "circle":
      return { ...ZERO, dx: (Math.cos(p * TAU) - 1) * 14, dy: Math.sin(p * TAU) * 14 }
    case "forward":
      return { ...ZERO, dy: e * 12, ds: e * 0.28 }
    case "toward":
      return { ...ZERO, dy: -e * 8, ds: 0.22 - e * 0.22 }
    case "down":
      return { ...ZERO, dy: -10 + e * 40 }
    case "up":
      return { ...ZERO, dy: 10 - e * 40 }
    case "side":
      return { ...ZERO, dx: -e * 46, tilt: e * 10 }
    case "shake":
      return { ...ZERO, dx: Math.sin(p * TAU * 3) * 9 }
    case "arc": {
      const a = Math.PI * e
      return { ...ZERO, dx: -Math.cos(a) * 32, dy: -Math.sin(a) * 18 }
    }
    case "j":
      return { ...ZERO, dx: Math.sin(p * Math.PI) * 14, dy: e * 22, roll: e * 70 }
    case "z":
      return { ...ZERO, ...zigzag(p) }
    case "twist":
      return { ...ZERO, roll: Math.sin(p * Math.PI) * 55 }
  }
}
