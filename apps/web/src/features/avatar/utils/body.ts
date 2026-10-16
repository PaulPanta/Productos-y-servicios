import type { SignLocation } from "@senas/shared"
import type { Point } from "./math"

/**
 * Geometría del avatar en el sistema de coordenadas del SVG (viewBox 0 0 400 460).
 * El avatar mira a quien observa: su mano derecha (dominante) aparece a la IZQUIERDA de la pantalla.
 */
export const AVATAR_VIEWBOX = { width: 400, height: 460 } as const
export const CENTER_X = AVATAR_VIEWBOX.width / 2

export const BODY = {
  head: { cx: CENTER_X, cy: 104, rx: 46, ry: 55 },
  neck: { top: 150, bottom: 186, halfWidth: 17 },
  shoulderY: 206,
  shoulderHalfWidth: 74,
  upperArm: 100,
  forearm: 96,
  /** Longitud de la palma en px (unidad de `synthesizeHandFrame`). */
  palm: 42,
} as const

export type Side = "dominant" | "weak"

/** Ubicaciones del avatar: las del léxico + deletreo + reposo. */
export type AvatarLocation = SignLocation | "fingerspell" | "rest"

/** Hombro de cada lado (dominante = derecha del avatar = izquierda de la pantalla). */
export const shoulderOf = (side: Side): Point => ({
  x: side === "dominant" ? CENTER_X - BODY.shoulderHalfWidth : CENTER_X + BODY.shoulderHalfWidth,
  y: BODY.shoulderY,
})

/** Profundidad (px hacia quien observa) de la mano en cada ubicación, para el IK 3D del brazo. */
const DEPTH: Record<AvatarLocation, number> = {
  forehead: 45,
  eyes: 55,
  mouth: 55,
  chin: 55,
  cheek: 40,
  chest: 40,
  shoulder: 50,
  neutral: 90,
  waist: 60,
  fingerspell: 85,
  rest: 10,
}

export const locationDepth = (location: AvatarLocation): number => DEPTH[location]

/** Centro de la mano (punto medio muñeca–nudillo medio) para la mano dominante. */
const DOMINANT_TARGETS: Record<AvatarLocation, Point> = {
  forehead: { x: 178, y: 66 },
  eyes: { x: 178, y: 96 },
  mouth: { x: 190, y: 136 },
  chin: { x: 190, y: 156 },
  cheek: { x: 152, y: 124 },
  chest: { x: 178, y: 258 },
  shoulder: { x: 112, y: 168 },
  neutral: { x: 160, y: 296 },
  waist: { x: 172, y: 352 },
  fingerspell: { x: 122, y: 236 },
  rest: { x: 118, y: 404 },
}

/** Inclinación base (grados, plano de la imagen) para que la mano luzca natural en cada zona. */
const BASE_TILT: Record<AvatarLocation, number> = {
  forehead: 0,
  eyes: 0,
  mouth: 0,
  chin: 0,
  cheek: 0,
  chest: -45,
  shoulder: 0,
  neutral: -15,
  waist: -35,
  fingerspell: 0,
  rest: 170,
}

/** Punto objetivo en el SVG para una ubicación y un lado (la mano débil se refleja). */
export const locationTarget = (location: AvatarLocation, side: Side): Point => {
  const p = DOMINANT_TARGETS[location]
  return side === "dominant" ? p : { x: 2 * CENTER_X - p.x, y: p.y }
}

export const locationTilt = (location: AvatarLocation): number => BASE_TILT[location]
