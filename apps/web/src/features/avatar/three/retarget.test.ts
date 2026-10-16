import { ALL_SHAPES, CURLED, EXT, type HandShape } from "@senas/shared"
import { Euler, Quaternion, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import {
  armChainRotations,
  type BodyAnchors,
  DEFAULT_THUMB_REST,
  fingerCurl,
  handShapeRotations,
  locationTarget3D,
  longFingerRotations,
  mirrorQuaternion,
  rightHandWorldRotation,
  solveTwoBoneIK,
  thumbRotations,
} from "./retarget"

const shape = (id: string): HandShape => {
  const s = ALL_SHAPES[id]
  if (!s) throw new Error(`sin forma ${id}`)
  return s
}

/** Ángulo con signo alrededor de Z de una rotación pura sobre Z. */
const angleZ = (q: Quaternion | undefined) => (q ? 2 * Math.atan2(q.z, q.w) : 0)

/** Medidas aproximadas del modelo de ejemplo (VRM1_Constraint_Twist_Sample). */
const ANCHORS: BodyAnchors = {
  eyes: new Vector3(0, 1.449, 0),
  neck: new Vector3(0, 1.313, -0.034),
  chest: new Vector3(0, 1.181, 0.004),
  hips: new Vector3(0, 0.908, 0.004),
  rightShoulder: new Vector3(-0.109, 1.274, -0.025),
  leftShoulder: new Vector3(0.109, 1.274, -0.025),
  palm: 0.066,
}

describe("dedos", () => {
  it("dedo extendido → flexión ~0; puño → flexión grande", () => {
    const ext = fingerCurl(EXT, "middle")
    expect(ext.proximal).toBeCloseTo(0)
    expect(ext.intermediate).toBeCloseTo(0)
    expect(ext.distal).toBeCloseTo(0)
    const fist = fingerCurl(CURLED, "middle")
    expect(fist.proximal).toBeGreaterThan(0.9)
    expect(fist.intermediate).toBeGreaterThan(1.8)
  })

  it("mano B: falanges con rotación ~identidad", () => {
    const rot = longFingerRotations(shape("B"), "right")
    for (const name of ["rightIndexIntermediate", "rightMiddleProximal", "rightRingDistal"]) {
      const q = rot.get(name) ?? new Quaternion(1, 0, 0, 0)
      expect(q.angleTo(new Quaternion())).toBeLessThan(0.08)
    }
  })

  it("flexión: derecha +Z, izquierda −Z (reflejo)", () => {
    const right = longFingerRotations(shape("A"), "right")
    const left = longFingerRotations(shape("A"), "left")
    expect(angleZ(right.get("rightMiddleIntermediate"))).toBeGreaterThan(1.5)
    expect(angleZ(left.get("leftMiddleIntermediate"))).toBeLessThan(-1.5)
    const r = right.get("rightIndexProximal") ?? new Quaternion()
    const l = left.get("leftIndexProximal") ?? new Quaternion()
    expect(mirrorQuaternion(r).angleTo(l)).toBeLessThan(1e-6)
  })

  it("la flexión lleva la punta del dedo derecho hacia la palma (−Y)", () => {
    const q = longFingerRotations(shape("A"), "right").get("rightMiddleProximal") ?? new Quaternion()
    const tip = new Vector3(-1, 0, 0).applyQuaternion(q)
    expect(tip.y).toBeLessThan(-0.6)
  })

  it("pulgar: el metacarpiano apunta a la dirección del modelo compartido", () => {
    const out = thumbRotations(shape("L"), "right", DEFAULT_THUMB_REST)
    const alongside = thumbRotations(shape("A"), "right", DEFAULT_THUMB_REST)
    const dirL = DEFAULT_THUMB_REST.metacarpal.clone().applyQuaternion(out.get("rightThumbMetacarpal") ?? new Quaternion())
    const dirA = DEFAULT_THUMB_REST.metacarpal.clone().applyQuaternion(alongside.get("rightThumbMetacarpal") ?? new Quaternion())
    // L: pulgar hacia el lado del índice (+Z en reposo); A: pegado, a lo largo de los dedos (−X).
    expect(dirL.z).toBeGreaterThan(0.8)
    expect(dirA.x).toBeLessThan(-0.8)
    expect(handShapeRotations("L", "left").has("leftThumbDistal")).toBe(true)
  })
})

describe("orientación de la mano", () => {
  it("deletreo: dedos hacia arriba y palma hacia quien observa", () => {
    const q = rightHandWorldRotation(shape("B"), { location: "fingerspell", rotation: { tilt: 0, pitch: 0, roll: 0 } })
    const fingers = new Vector3(-1, 0, 0).applyQuaternion(q)
    const palm = new Vector3(0, -1, 0).applyQuaternion(q)
    expect(fingers.y).toBeGreaterThan(0.9)
    expect(palm.z).toBeGreaterThan(0.9)
  })

  it("reposo: dedos hacia abajo", () => {
    const q = rightHandWorldRotation(shape("FLAT"), { location: "rest", rotation: { tilt: 0, pitch: 0, roll: 0 } })
    expect(new Vector3(-1, 0, 0).applyQuaternion(q).y).toBeLessThan(-0.9)
  })
})

describe("IK de dos huesos", () => {
  const root = new Vector3(-0.1, 1.27, 0)
  const pole = new Vector3(-0.5, -1, -0.3)

  it("alcanza un objetivo alcanzable respetando las longitudes", () => {
    const target = new Vector3(-0.05, 1.25, 0.25)
    const s = solveTwoBoneIK(root, target, 0.22, 0.21, pole)
    expect(s.reachable).toBe(true)
    expect(s.wrist.distanceTo(target)).toBeLessThan(1e-4)
    expect(s.elbow.distanceTo(root)).toBeCloseTo(0.22, 4)
    expect(s.elbow.distanceTo(s.wrist)).toBeCloseTo(0.21, 4)
    // El codo cae hacia el polo (abajo).
    expect(s.elbow.y).toBeLessThan(root.y)
  })

  it("acota un objetivo inalcanzable a la longitud del brazo", () => {
    const target = new Vector3(-2, 1.27, 0)
    const s = solveTwoBoneIK(root, target, 0.22, 0.21, pole)
    expect(s.reachable).toBe(false)
    expect(s.wrist.distanceTo(root)).toBeCloseTo(0.43, 3)
    expect(s.wrist.y).toBeCloseTo(1.27, 3)
  })

  it("las rotaciones locales reproducen codo, muñeca y orientación (cinemática directa)", () => {
    for (const side of ["right", "left"] as const) {
      const sgn = side === "right" ? -1 : 1
      const shoulder = new Vector3(sgn * 0.1, 1.27, 0)
      const target = new Vector3(sgn * 0.05, 1.3, 0.25)
      const ik = solveTwoBoneIK(shoulder, target, 0.22, 0.21, new Vector3(sgn * 0.5, -1, -0.3))
      const parentWorld = new Quaternion().setFromEuler(new Euler(0.05, 0.02, 0.03))
      const handWorld = new Quaternion().setFromEuler(new Euler(0.3, -0.4, 0.2))
      const r = armChainRotations({ side, parentWorld, shoulder, elbow: ik.elbow, wrist: ik.wrist, handWorld, pole: new Vector3(0, -1, 0) })
      const upperWorld = parentWorld.clone().multiply(r.upperArm)
      const elbow = shoulder.clone().add(new Vector3(sgn * 0.22, 0, 0).applyQuaternion(upperWorld))
      const lowerWorld = upperWorld.clone().multiply(r.lowerArm)
      const wrist = elbow.clone().add(new Vector3(sgn * 0.21, 0, 0).applyQuaternion(lowerWorld))
      expect(elbow.distanceTo(ik.elbow)).toBeLessThan(1e-4)
      expect(wrist.distanceTo(target)).toBeLessThan(1e-4)
      expect(lowerWorld.clone().multiply(r.hand).angleTo(handWorld)).toBeLessThan(1e-4)
    }
  })
})

describe("ubicaciones", () => {
  it("frente sobre barbilla sobre pecho sobre cintura", () => {
    const y = (l: Parameters<typeof locationTarget3D>[0]) => locationTarget3D(l, "right", ANCHORS).y
    expect(y("forehead")).toBeGreaterThan(y("chin"))
    expect(y("chin")).toBeGreaterThan(y("chest"))
    expect(y("chest")).toBeGreaterThan(y("waist"))
    expect(y("waist")).toBeGreaterThan(y("rest"))
  })

  it("las ubicaciones quedan frente al cuerpo y del lado de la mano; la izquierda se refleja", () => {
    for (const l of ["forehead", "chin", "chest", "neutral", "fingerspell"] as const) {
      const r = locationTarget3D(l, "right", ANCHORS)
      const left = locationTarget3D(l, "left", ANCHORS)
      expect(r.z).toBeGreaterThan(ANCHORS.chest.z)
      expect(r.x).toBeLessThanOrEqual(0)
      expect(left.x).toBeCloseTo(-r.x, 6)
      expect(left.y).toBeCloseTo(r.y, 6)
    }
  })

  it("aplica el desplazamiento del movimiento (px del SVG → metros)", () => {
    const base = locationTarget3D("neutral", "right", ANCHORS)
    const moved = locationTarget3D("neutral", "right", ANCHORS, { x: 0, y: 74, z: 0 })
    expect(moved.y - base.y).toBeCloseTo(0.109, 3)
  })
})
