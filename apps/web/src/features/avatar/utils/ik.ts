import type { Point } from "./math"

export interface Point3 {
  readonly x: number
  readonly y: number
  readonly z: number
}

const sub3 = (a: Point3, b: Point3): Point3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const add3 = (a: Point3, b: Point3): Point3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const mul3 = (a: Point3, s: number): Point3 => ({ x: a.x * s, y: a.y * s, z: a.z * s })
const dot3 = (a: Point3, b: Point3) => a.x * b.x + a.y * b.y + a.z * b.z
const len3 = (a: Point3) => Math.sqrt(dot3(a, a))

/**
 * IK de dos huesos (hombro → codo → muñeca) en 3D con vector polar.
 * El codo se coloca en el plano formado por el eje hombro–muñeca y la dirección `pole`
 * (p. ej. hacia abajo y afuera). Si la muñeca está fuera de alcance, el brazo se estira hacia ella.
 * Coordenadas: x derecha, y abajo (como el SVG), z hacia quien observa.
 */
export const solveElbow3D = (shoulder: Point3, wrist: Point3, upper: number, fore: number, pole: Point3): Point3 => {
  const toWrist = sub3(wrist, shoulder)
  const rawD = len3(toWrist)
  if (rawD < 1e-6) return add3(shoulder, mul3(pole, upper / (len3(pole) || 1)))
  const u = mul3(toWrist, 1 / rawD)
  const d = Math.min(upper + fore - 1e-3, Math.max(Math.abs(upper - fore) + 1e-3, rawD))
  const a = (upper * upper - fore * fore + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a))
  // Componente del polo perpendicular al eje del brazo.
  let v = sub3(pole, mul3(u, dot3(pole, u)))
  let lv = len3(v)
  if (lv < 1e-6) {
    // Polo paralelo al brazo: cualquier perpendicular sirve.
    v = Math.abs(u.y) < 0.9 ? sub3({ x: 0, y: 1, z: 0 }, mul3(u, u.y)) : sub3({ x: 1, y: 0, z: 0 }, mul3(u, u.x))
    lv = len3(v)
  }
  return add3(add3(shoulder, mul3(u, a)), mul3(v, h / lv))
}

/** Proyección ortográfica frontal de un punto 3D al SVG. */
export const toScreen = (p: Point3): Point => ({ x: p.x, y: p.y })
