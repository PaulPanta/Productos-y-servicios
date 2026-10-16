import type { VRM } from "@pixiv/three-vrm"
import { ALL_SHAPES } from "@senas/shared"
import { type Object3D, Quaternion, Vector3 } from "three"
import type { Frame3D, HandKey3D, NonManual, WeightedKey } from "./pose3d"
import {
  type ArmSide,
  armChainRotations,
  type BodyAnchors,
  type BoneRotations,
  boneName,
  handShapeRotations,
  locationTarget3D,
  mirrorQuaternion,
  rightHandWorldRotation,
  solveTwoBoneIK,
  type ThumbRest,
} from "./retarget"

/** Medidas del modelo tomadas en pose T (huesos normalizados, mundo). */
interface RestMeasures {
  readonly upper: number
  readonly lower: number
  /** Vector muñeca → centro de la palma de la mano derecha en reposo. */
  readonly palmCenter: Vector3
  readonly palm: number
  readonly thumb: ThumbRest
  readonly eyeOffset: Vector3
}

const SIDES: readonly ArmSide[] = ["right", "left"]
const FACE_EXPRESSIONS = ["happy", "sad", "surprised", "aa", "oh", "ih", "ee", "ou"] as const

const BLINK_S = 0.16

/** Número pseudoaleatorio determinista en [0, 1) (intervalos de parpadeo irregulares). */
const pseudoRandom = (seed: number): number => {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

const worldPos = (o: Object3D | null | undefined): Vector3 => (o ? o.getWorldPosition(new Vector3()) : new Vector3())

/** Controla el esqueleto normalizado de un VRM a partir de frames 3D de la línea de tiempo. */
export class AvatarRig3D {
  private readonly rest: RestMeasures
  private blinkAt = 2.5
  private readonly bones = new Map<string, Object3D>()

  constructor(private readonly vrm: VRM) {
    vrm.humanoid.resetNormalizedPose()
    vrm.scene.updateMatrixWorld(true)
    this.rest = this.measure()
  }

  bone(name: string): Object3D | null {
    const cached = this.bones.get(name)
    if (cached) return cached
    const node = this.vrm.humanoid.getNormalizedBoneNode(name as never)
    if (node) this.bones.set(name, node)
    return node
  }

  private measure(): RestMeasures {
    const p = (n: string) => worldPos(this.bone(n))
    const upperArm = p("rightUpperArm")
    const lowerArm = p("rightLowerArm")
    const hand = p("rightHand")
    const middle = p("rightMiddleProximal")
    const dir = (a: string, b: string) => p(b).sub(p(a)).normalize()
    const head = p("head")
    const eyes = this.bone("leftEye") && this.bone("rightEye") ? p("leftEye").add(p("rightEye")).multiplyScalar(0.5) : head.clone()
    return {
      upper: upperArm.distanceTo(lowerArm),
      lower: lowerArm.distanceTo(hand),
      palmCenter: middle.clone().sub(hand).multiplyScalar(0.5),
      palm: middle.distanceTo(hand),
      thumb: {
        metacarpal: dir("rightThumbMetacarpal", "rightThumbProximal"),
        proximal: dir("rightThumbProximal", "rightThumbDistal"),
        distal: dir("rightThumbProximal", "rightThumbDistal"),
      },
      eyeOffset: eyes.sub(head),
    }
  }

  /** Puntos de referencia actuales (con la respiración/balanceo aplicados). */
  anchors(): BodyAnchors {
    const p = (n: string) => worldPos(this.bone(n))
    const head = this.bone("head")
    const eyes = head
      ? worldPos(head).add(this.rest.eyeOffset.clone().applyQuaternion(head.getWorldQuaternion(new Quaternion())))
      : p("neck")
    return {
      eyes,
      neck: p("neck"),
      chest: this.bone("upperChest") ? p("upperChest") : p("chest"),
      hips: p("hips"),
      rightShoulder: p("rightUpperArm"),
      leftShoulder: p("leftUpperArm"),
      palm: this.rest.palm,
    }
  }

  get armLength(): number {
    return this.rest.upper + this.rest.lower
  }

  /** Rotaciones locales de un brazo completo (brazo, antebrazo, mano y dedos) para una clave. */
  solveKey(key: HandKey3D, side: ArmSide, anchors: BodyAnchors): BoneRotations {
    const shape = ALL_SHAPES[key.shape] ?? ALL_SHAPES.FLAT
    // La orientación se calcula para la mano derecha y se refleja para la izquierda.
    const rightHand = rightHandWorldRotation(shape, key)
    const handWorld = side === "right" ? rightHand : mirrorQuaternion(rightHand)
    const center = locationTarget3D(key.location, side, anchors, key.offset)
    const palmCenter = side === "right" ? this.rest.palmCenter.clone() : this.rest.palmCenter.clone().setX(-this.rest.palmCenter.x)
    const wristTarget = center.sub(palmCenter.applyQuaternion(handWorld))

    const shoulderNode = this.bone(boneName(side, "upperArm"))
    const parent = shoulderNode?.parent
    const parentWorld = parent ? parent.getWorldQuaternion(new Quaternion()) : new Quaternion()
    const shoulder = worldPos(shoulderNode)
    const s = side === "right" ? -1 : 1
    // Codo hacia abajo, afuera y un poco atrás.
    const pole = new Vector3(s * 0.55, -1, -0.35)
    const ik = solveTwoBoneIK(shoulder, wristTarget, this.rest.upper, this.rest.lower, pole)
    const chain = armChainRotations({ side, parentWorld, shoulder, elbow: ik.elbow, wrist: ik.wrist, handWorld, pole })
    // Las direcciones de reposo del pulgar se midieron en la mano derecha; la izquierda se refleja.
    const out = handShapeRotations(key.shape, side, this.rest.thumb)
    out.set(boneName(side, "upperArm"), chain.upperArm)
    out.set(boneName(side, "lowerArm"), chain.lowerArm)
    out.set(boneName(side, "hand"), chain.hand)
    return out
  }

  /** Mezcla (slerp) las claves ponderadas de un lado. */
  private solveWeighted(keys: readonly WeightedKey[], side: ArmSide, anchors: BodyAnchors): BoneRotations {
    const [first, ...others] = keys
    if (!first) return new Map()
    const acc = this.solveKey(first.key, side, anchors)
    let total = first.weight
    for (const k of others) {
      if (k.weight <= 1e-4) continue
      const next = this.solveKey(k.key, side, anchors)
      total += k.weight
      const t = k.weight / total
      for (const [name, q] of next) {
        const cur = acc.get(name)
        if (cur) cur.slerp(q, t)
        else acc.set(name, q)
      }
    }
    return acc
  }

  /** Aplica un frame: postura idle (respiración), brazos/manos, cabeza y expresiones. */
  apply(frame: Frame3D, timeSec: number): void {
    const breathe = Math.sin(timeSec * 1.6)
    const sway = Math.sin(timeSec * 0.55)
    this.setEuler("spine", 0.01 * breathe, 0.012 * sway, 0.008 * sway)
    this.setEuler("chest", 0.012 * breathe, 0, 0)
    this.setEuler("rightShoulder", 0, 0, -0.012 * breathe)
    this.setEuler("leftShoulder", 0, 0, 0.012 * breathe)
    this.setEuler("neck", 0, 0.02 * Math.sin(timeSec * 0.4), 0)
    const face = frame.face
    this.setEuler("head", face.headPitch + 0.015 * Math.sin(timeSec * 0.9), 0.03 * Math.sin(timeSec * 0.33), face.headTilt)
    this.vrm.scene.updateMatrixWorld(true)

    const anchors = this.anchors()
    for (const side of SIDES) {
      const keys = side === "right" ? frame.dominant : frame.weak
      for (const [name, q] of this.solveWeighted(keys, side, anchors)) {
        const node = this.bone(name)
        if (node) node.quaternion.copy(q)
      }
      // Actualiza la cadena para que el siguiente lado use posiciones vigentes.
      this.vrm.scene.updateMatrixWorld(true)
    }
    this.applyFace(face, timeSec)
  }

  private setEuler(name: string, x: number, y: number, z: number) {
    this.bone(name)?.rotation.set(x, y, z)
  }

  private applyFace(face: NonManual, timeSec: number) {
    const em = this.vrm.expressionManager
    if (!em) return
    for (const name of FACE_EXPRESSIONS) em.setValue(name, face[name])
    // Parpadeo periódico (~150 ms) cada 2.5–5 s.
    if (timeSec > this.blinkAt + BLINK_S) this.blinkAt = timeSec + 2.5 + pseudoRandom(timeSec) * 2.5
    const b = timeSec - this.blinkAt
    const blink = b >= 0 && b <= BLINK_S ? Math.sin((b / BLINK_S) * Math.PI) : 0
    em.setValue("blink", blink * (1 - face.happy * 0.6))
  }
}
