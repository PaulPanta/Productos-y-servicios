export interface Point {
  readonly x: number
  readonly y: number
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
export const lerpPoint = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) })
export const easeInOut = (t: number): number => {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}
export const dist = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y)
