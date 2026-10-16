/** Vector 3D usado por MediaPipe (x, y normalizados a la imagen; z profundidad relativa). */
export interface Vec3 {
  readonly x: number
  readonly y: number
  readonly z: number
}

export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z })
export const add = (a: Vec3, b: Vec3): Vec3 => vec(a.x + b.x, a.y + b.y, a.z + b.z)
export const sub = (a: Vec3, b: Vec3): Vec3 => vec(a.x - b.x, a.y - b.y, a.z - b.z)
export const scale = (a: Vec3, s: number): Vec3 => vec(a.x * s, a.y * s, a.z * s)
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a: Vec3, b: Vec3): Vec3 => vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
export const length = (a: Vec3): number => Math.sqrt(dot(a, a))
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b))

export const normalize = (a: Vec3): Vec3 => {
  const l = length(a)
  return l < 1e-9 ? vec(0, 0, 0) : scale(a, 1 / l)
}

/** Ángulo (radianes) entre dos vectores. */
export const angleBetween = (a: Vec3, b: Vec3): number => {
  const la = length(a)
  const lb = length(b)
  if (la < 1e-9 || lb < 1e-9) return 0
  const c = Math.min(1, Math.max(-1, dot(a, b) / (la * lb)))
  return Math.acos(c)
}

/** Rota `v` alrededor del eje unitario `axis` (fórmula de Rodrigues). */
export const rotateAround = (v: Vec3, axis: Vec3, angle: number): Vec3 => {
  const k = normalize(axis)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return add(add(scale(v, cos), scale(cross(k, v), sin)), scale(k, dot(k, v) * (1 - cos)))
}

export const deg = (d: number): number => (d * Math.PI) / 180
