import { ALL_SHAPES, type FingerPose, type HandRotation, type HandShape, synthesizeHandFrame } from "@senas/shared"
import { Euler, Matrix4, Quaternion, Vector3 } from "three"
import type { AvatarLocation } from "../utils/body"
import type { HandKey3D, MotionOffset3D } from "./pose3d"

/**
 * Retargeting del modelo paramétrico de la mano (packages/shared) y de la línea de tiempo del
 * avatar a los huesos normalizados de un VRM 1.0.
 *
 * Convenciones de los huesos normalizados (VRM 1.0): en pose T todos tienen rotación identidad y
 * ejes alineados con el mundo; el modelo mira a +Z, +Y arriba y su IZQUIERDA es +X. Los brazos
 * van a lo largo de ±X con las palmas hacia −Y y el pulgar hacia +Z.
 *
 * Todo se resuelve para la mano DERECHA (dominante) y la izquierda se obtiene reflejando respecto
 * del plano sagital (x → −x), que para cuaterniones es (x, y, z, w) → (x, −y, −z, w).
 *
 * Marco de la mano compartido (synthesizeHandFrame): +y hacia los dedos, +x hacia el índice,
 * +z lado palma. Es una mano derecha: con la palma hacia quien observa y los dedos arriba, el
 * marco coincide con los ejes del mundo (x → +X, y → +Y, z → +Z).
 */

export type ArmSide = "right" | "left"
export type BoneRotations = Map<string, Quaternion>

const DEG = Math.PI / 180

/** Refleja un cuaternión respecto del plano YZ (mano derecha ⇄ izquierda). */
export const mirrorQuaternion = (q: Quaternion): Quaternion => new Quaternion(q.x, -q.y, -q.z, q.w)

/** Signo del eje X hacia el que apunta el brazo en pose T: derecha −1, izquierda +1. */
export const armAxisSign = (side: ArmSide): number => (side === "right" ? -1 : 1)

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const boneName = (side: ArmSide, part: string): string => `${side}${capitalize(part)}`

// ---------------------------------------------------------------------------
// Dedos
// ---------------------------------------------------------------------------

type LongFinger = "index" | "middle" | "ring" | "pinky"
const VRM_FINGER: Record<LongFinger, string> = { index: "Index", middle: "Middle", ring: "Ring", pinky: "Little" }
const LONG_FINGERS: readonly LongFinger[] = ["index", "middle", "ring", "pinky"]
/** Abanico natural de los dedos (mismo valor que el modelo compartido). */
const DEFAULT_SPREAD: Record<LongFinger, number> = { index: 3, middle: 0, ring: -3, pinky: -8 }

export interface FingerCurl {
  /** Flexión en radianes de las falanges proximal, media y distal. */
  readonly proximal: number
  readonly intermediate: number
  readonly distal: number
  /** Abducción (radianes, + hacia el índice). */
  readonly spread: number
}

/** Ángulos (radianes) de un dedo largo a partir del FingerPose en grados. */
export const fingerCurl = (pose: FingerPose, finger: LongFinger): FingerCurl => ({
  proximal: pose.mcp * DEG,
  intermediate: pose.pip * DEG,
  distal: (pose.dip ?? pose.pip * 0.7) * DEG,
  spread: (DEFAULT_SPREAD[finger] + (pose.spread ?? 0)) * DEG,
})

const Z_AXIS = new Vector3(0, 0, 1)
const Y_AXIS = new Vector3(0, 1, 0)
const axisAngle = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle)

/**
 * Rotaciones locales de los huesos de los dedos largos.
 * Mano derecha (dedos hacia −X, palma −Y, índice +Z): flexionar = +rotación en Z, abrir hacia el
 * índice = +rotación en Y. La izquierda es el reflejo (flexión en −Z).
 */
export const longFingerRotations = (shape: HandShape, side: ArmSide): BoneRotations => {
  const out: BoneRotations = new Map()
  for (const finger of LONG_FINGERS) {
    const c = fingerCurl(shape.fingers[finger], finger)
    const name = VRM_FINGER[finger]
    const proximal = axisAngle(Y_AXIS, c.spread).multiply(axisAngle(Z_AXIS, c.proximal))
    const parts: [string, Quaternion][] = [
      ["Proximal", proximal],
      ["Intermediate", axisAngle(Z_AXIS, c.intermediate)],
      ["Distal", axisAngle(Z_AXIS, c.distal)],
    ]
    for (const [part, q] of parts) out.set(boneName(side, `${name}${part}`), side === "right" ? q : mirrorQuaternion(q))
  }
  return out
}

/** Marco de la mano → mundo para la mano derecha en reposo (pose T): x→+Z, y→−X, z→−Y. */
export const handFrameToRestWorld = (v: { x: number; y: number; z: number }): Vector3 => new Vector3(-v.y, -v.z, v.x)

/** Direcciones de reposo de los tres huesos del pulgar DERECHO (en el marco de la mano, = mundo en pose T). */
export interface ThumbRest {
  readonly metacarpal: Vector3
  readonly proximal: Vector3
  readonly distal: Vector3
}

/**
 * Rotaciones del pulgar: se generan los puntos del pulgar con el modelo compartido (que codifica
 * abducción/oposición/flexión) y cada hueso se orienta hacia su segmento con el arco mínimo,
 * encadenando los marcos padre.
 */
export const thumbRotations = (shape: HandShape, side: ArmSide, rest: ThumbRest): BoneRotations => {
  const pts = synthesizeHandFrame({ ...shape, rotation: undefined })
  const at = (i: number) => handFrameToRestWorld(pts[i] ?? { x: 0, y: 0, z: 0 })
  const targets = [at(2).sub(at(1)), at(3).sub(at(2)), at(4).sub(at(3))].map((v) => v.normalize())
  const rests = [rest.metacarpal, rest.proximal, rest.distal].map((v) => v.clone().normalize())
  const names = ["ThumbMetacarpal", "ThumbProximal", "ThumbDistal"]
  const out: BoneRotations = new Map()
  const parent = new Quaternion()
  names.forEach((n, i) => {
    const target = (targets[i] as Vector3).clone().applyQuaternion(parent.clone().invert())
    const q = new Quaternion().setFromUnitVectors(rests[i] as Vector3, target)
    parent.multiply(q)
    out.set(boneName(side, n), side === "right" ? q : mirrorQuaternion(q))
  })
  return out
}

export const DEFAULT_THUMB_REST: ThumbRest = {
  metacarpal: new Vector3(-1, 0, 1).normalize(),
  proximal: new Vector3(-1, 0, 1).normalize(),
  distal: new Vector3(-1, 0, 1).normalize(),
}

export const handShapeRotations = (shapeId: string, side: ArmSide, thumbRest: ThumbRest = DEFAULT_THUMB_REST): BoneRotations => {
  const shape = ALL_SHAPES[shapeId] ?? ALL_SHAPES.FLAT
  const out: BoneRotations = new Map()
  if (!shape) return out
  for (const [k, v] of longFingerRotations(shape, side)) out.set(k, v)
  for (const [k, v] of thumbRotations(shape, side, thumbRest)) out.set(k, v)
  return out
}

// ---------------------------------------------------------------------------
// Orientación de la mano
// ---------------------------------------------------------------------------

/** Cuaternión de una rotación del modelo compartido: p' = Rz(tilt)·Rx(pitch)·Ry(roll)·p. */
export const handRotationQuaternion = (r: HandRotation | undefined): Quaternion =>
  new Quaternion().setFromEuler(new Euler((r?.pitch ?? 0) * DEG, (r?.roll ?? 0) * DEG, (r?.tilt ?? 0) * DEG, "ZXY"))

/** Rotación de reposo del marco de la mano derecha (ver `handFrameToRestWorld`). */
const REST_HAND_FRAME = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)),
)

/** Orientación base (grados) de la mano según la ubicación, sobre "palma hacia quien observa, dedos arriba". */
export const LOCATION_ORIENTATION: Readonly<Record<AvatarLocation, Required<HandRotation>>> = {
  fingerspell: { tilt: 8, pitch: 0, roll: -12 },
  forehead: { tilt: -60, pitch: 0, roll: -15 },
  eyes: { tilt: 35, pitch: 0, roll: 150 },
  mouth: { tilt: 15, pitch: 0, roll: 170 },
  chin: { tilt: 15, pitch: 0, roll: 170 },
  cheek: { tilt: 25, pitch: 0, roll: -150 },
  chest: { tilt: -85, pitch: 45, roll: 0 },
  shoulder: { tilt: 0, pitch: 0, roll: -10 },
  neutral: { tilt: 20, pitch: 0, roll: 0 },
  waist: { tilt: 40, pitch: 0, roll: 0 },
  // Brazo relajado: dedos abajo, palma hacia el muslo, pulgar adelante.
  rest: { tilt: 180, pitch: 0, roll: -90 },
}

/**
 * Rotación MUNDIAL del hueso de la mano derecha para que el marco de la mano quede con la
 * orientación deseada: B = Q_deseada · Q_reposo⁻¹.
 */
export const rightHandWorldRotation = (shape: HandShape | undefined, key: Pick<HandKey3D, "location" | "rotation">): Quaternion => {
  const desired = handRotationQuaternion(LOCATION_ORIENTATION[key.location])
    .multiply(handRotationQuaternion(key.rotation))
    .multiply(handRotationQuaternion(shape?.rotation))
  return desired.multiply(REST_HAND_FRAME.clone().invert())
}

// ---------------------------------------------------------------------------
// IK de dos huesos
// ---------------------------------------------------------------------------

export interface TwoBoneSolution {
  readonly elbow: Vector3
  /** Posición final de la muñeca (igual al objetivo si es alcanzable). */
  readonly wrist: Vector3
  readonly reachable: boolean
}

/**
 * IK analítico (ley de cosenos) con vector polar: el codo queda en el plano formado por el eje
 * hombro→objetivo y la dirección `pole`. Objetivos fuera de alcance se acercan sobre ese eje.
 */
export const solveTwoBoneIK = (root: Vector3, target: Vector3, upper: number, lower: number, pole: Vector3): TwoBoneSolution => {
  const toTarget = target.clone().sub(root)
  const raw = toTarget.length()
  const u = raw > 1e-9 ? toTarget.clone().divideScalar(raw) : pole.clone().normalize()
  const maxReach = upper + lower - 1e-4
  const minReach = Math.abs(upper - lower) + 1e-4
  const d = Math.min(maxReach, Math.max(minReach, raw))
  const reachable = raw <= upper + lower + 1e-6 && raw >= Math.abs(upper - lower) - 1e-6
  const a = (upper * upper - lower * lower + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a))
  let v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)))
  if (v.lengthSq() < 1e-10) v = Math.abs(u.y) < 0.9 ? new Vector3(0, -1, 0).sub(u.clone().multiplyScalar(-u.y)) : new Vector3(1, 0, 0)
  v.normalize()
  const elbow = root.clone().add(u.clone().multiplyScalar(a)).add(v.multiplyScalar(h))
  const wrist = root.clone().add(u.clone().multiplyScalar(d))
  return { elbow, wrist, reachable }
}

export interface ArmChainInput {
  readonly side: ArmSide
  /** Rotación mundial del padre del brazo (hombro/clavícula). */
  readonly parentWorld: Quaternion
  readonly shoulder: Vector3
  readonly elbow: Vector3
  readonly wrist: Vector3
  /** Rotación mundial deseada del hueso de la mano. */
  readonly handWorld: Quaternion
  /** Dirección polar de respaldo si el brazo queda recto. */
  readonly pole: Vector3
}

export interface ArmChainRotations {
  readonly upperArm: Quaternion
  readonly lowerArm: Quaternion
  readonly hand: Quaternion
}

const basisQuaternion = (x: Vector3, y: Vector3, z: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))

/** Límite de pronación/supinación que absorbe el antebrazo (el resto lo gira la muñeca). */
const MAX_FOREARM_TWIST = 110 * DEG

/**
 * Rotaciones locales de brazo, antebrazo y mano. El codo es una bisagra sobre el eje local
 * (0, −s, 0) (s = signo del brazo): la derecha flexiona con +Y y la izquierda con −Y.
 * El giro de la mano alrededor del eje del antebrazo se transfiere al antebrazo (pronación).
 */
export const armChainRotations = (input: ArmChainInput): ArmChainRotations => {
  const s = armAxisSign(input.side)
  const boneAxis = new Vector3(s, 0, 0)
  const hinge = new Vector3(0, -s, 0)
  const a = input.elbow.clone().sub(input.shoulder).normalize()
  const f = input.wrist.clone().sub(input.elbow).normalize()
  let n = a.clone().cross(f)
  if (n.lengthSq() < 1e-8) n = a.clone().cross(input.pole)
  if (n.lengthSq() < 1e-8) n = a.clone().cross(new Vector3(0, 0, 1))
  n.normalize()
  const world = basisQuaternion(a, n, a.clone().cross(n))
  const local = basisQuaternion(boneAxis, hinge, boneAxis.clone().cross(hinge))
  const upperWorld = world.multiply(local.invert())
  const upperArm = input.parentWorld.clone().invert().multiply(upperWorld)

  const bend = axisAngle(hinge, a.angleTo(f))
  const lowerWorldNoTwist = upperWorld.clone().multiply(bend)
  const handLocal = lowerWorldNoTwist.clone().invert().multiply(input.handWorld)
  // Descomposición giro/balanceo: q = giro(eje del hueso) · balanceo.
  const proj = boneAxis.clone().multiplyScalar(new Vector3(handLocal.x, handLocal.y, handLocal.z).dot(boneAxis))
  let twist = new Quaternion(proj.x, proj.y, proj.z, handLocal.w)
  if (twist.lengthSq() < 1e-10) twist = new Quaternion()
  twist.normalize()
  if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w)
  const twistAngle = 2 * Math.acos(Math.min(1, twist.w))
  if (twistAngle > MAX_FOREARM_TWIST) twist.slerp(new Quaternion(), 1 - MAX_FOREARM_TWIST / twistAngle)
  const lowerArm = bend.clone().multiply(twist)
  const hand = twist.clone().invert().multiply(handLocal)
  return { upperArm, lowerArm, hand }
}

// ---------------------------------------------------------------------------
// Ubicaciones en el cuerpo
// ---------------------------------------------------------------------------

/** Puntos de referencia del cuerpo medidos en el modelo cargado (mundo). */
export interface BodyAnchors {
  /** Punto medio entre los ojos. */
  readonly eyes: Vector3
  readonly neck: Vector3
  readonly chest: Vector3
  readonly hips: Vector3
  readonly rightShoulder: Vector3
  readonly leftShoulder: Vector3
  /** Longitud de la palma (muñeca → nudillo medio). */
  readonly palm: number
}

/** Unidad de "cabeza": distancia vertical cuello → ojos. */
export const headUnit = (b: BodyAnchors): number => Math.max(1e-3, b.eyes.y - b.neck.y)

interface LocationSpec {
  readonly from: "eyes" | "neck" | "chest" | "hips" | "shoulder"
  /** Desplazamiento en unidades de cabeza: lateral (+ hacia el lado de la mano), arriba, adelante. */
  readonly lateral: number
  readonly up: number
  readonly forward: number
}

/** Centro de la mano para cada ubicación (calibrado visualmente con el modelo de ejemplo). */
export const LOCATION_SPECS: Readonly<Record<AvatarLocation, LocationSpec>> = {
  forehead: { from: "eyes", lateral: 0.75, up: 0.2, forward: 0.7 },
  eyes: { from: "eyes", lateral: 0.45, up: 0, forward: 1.0 },
  mouth: { from: "eyes", lateral: 0.12, up: -1.3, forward: 0.95 },
  chin: { from: "eyes", lateral: 0.05, up: -1.5, forward: 0.65 },
  cheek: { from: "eyes", lateral: 0.85, up: -0.45, forward: 0.55 },
  chest: { from: "chest", lateral: 0.6, up: 0.2, forward: 1.3 },
  shoulder: { from: "shoulder", lateral: 0.1, up: 0.6, forward: 0.9 },
  neutral: { from: "chest", lateral: 0.7, up: -0.5, forward: 2.4 },
  waist: { from: "hips", lateral: 0.6, up: 0.9, forward: 1.6 },
  fingerspell: { from: "shoulder", lateral: -0.15, up: -0.35, forward: 2.3 },
  rest: { from: "hips", lateral: 1.6, up: -0.6, forward: 0.35 },
}

/** Conversión de px del avatar 2D a metros del modelo: la media espalda del SVG mide 74 px. */
export const svgPxToModel = (b: BodyAnchors): number => Math.abs(b.leftShoulder.x - b.rightShoulder.x) / 2 / 74

/**
 * Objetivo 3D del centro de la mano para una ubicación y un lado (+ desplazamiento del movimiento
 * en px del SVG). `side` = lado del brazo que alcanza el punto.
 */
export const locationTarget3D = (location: AvatarLocation, side: ArmSide, b: BodyAnchors, offset?: MotionOffset3D): Vector3 => {
  const spec = LOCATION_SPECS[location]
  const hu = headUnit(b)
  const s = armAxisSign(side)
  const base = spec.from === "shoulder" ? (side === "right" ? b.rightShoulder : b.leftShoulder) : b[spec.from]
  const p = base.clone().add(new Vector3(s * spec.lateral * hu, spec.up * hu, spec.forward * hu))
  if (offset) {
    const k = svgPxToModel(b)
    p.add(new Vector3(offset.x * k, offset.y * k, offset.z * k))
  }
  return p
}
