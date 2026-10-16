import { BODY, type Side, shoulderOf } from "./body"
import { solveElbow3D } from "./ik"
import type { Point } from "./math"
import { type ProjectedPoint, projectHand } from "./projection"
import type { AvatarFrame, HandPose } from "./timeline"

export interface ArmRig {
  readonly shoulder: Point
  readonly elbow: Point
  readonly wrist: Point
  readonly hand: readonly ProjectedPoint[]
}

export interface AvatarRig {
  readonly dominant: ArmRig
  readonly weak: ArmRig
}

/** Ángulo de cámara ligeramente girado para dar volumen a las manos. */
export const AVATAR_VIEW = { yaw: -12, pitch: 8 } as const

export const rigArm = (pose: HandPose, side: Side): ArmRig => {
  const hand = projectHand(pose.points, {
    center: pose.center,
    size: BODY.palm * pose.scale,
    mirror: side === "weak",
    view: side === "weak" ? { yaw: -AVATAR_VIEW.yaw, pitch: AVATAR_VIEW.pitch } : AVATAR_VIEW,
  })
  const shoulder = shoulderOf(side)
  const wrist = hand[0] ?? pose.center
  const pole = { x: side === "dominant" ? -0.5 : 0.5, y: 1, z: -0.35 }
  const e = solveElbow3D({ ...shoulder, z: 0 }, { ...wrist, z: pose.depth }, BODY.upperArm, BODY.forearm, pole)
  const elbow = { x: e.x, y: e.y }
  return { shoulder, elbow, wrist, hand }
}

/** Calcula todo el esqueleto 2D (brazos + manos) de un frame del avatar. */
export const rigAvatar = (frame: AvatarFrame): AvatarRig => ({
  dominant: rigArm(frame.dominant, "dominant"),
  weak: rigArm(frame.weak, "weak"),
})
