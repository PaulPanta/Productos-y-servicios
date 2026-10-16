import { ALL_SHAPES, synthesizeHandFrame } from "@senas/shared"
import { memo } from "react"
import { boundsOf, projectHand } from "../utils/projection"
import { AVATAR_VIEW } from "../utils/rig"
import { HandSvg } from "./HandSvg"

interface HandGlyphProps {
  readonly shape: string
  readonly size?: number
}

/** Miniatura estática de una configuración manual (alfabeto / diccionario). */
export const HandGlyph = memo(function HandGlyph({ shape, size = 56 }: HandGlyphProps) {
  const handShape = ALL_SHAPES[shape]
  if (!handShape) return null
  const points = projectHand(synthesizeHandFrame(handShape), { center: { x: 0, y: 0 }, size: 20, view: AVATAR_VIEW })
  const b = boundsOf(points)
  const pad = 6
  const side = Math.max(b.width, b.height) + pad * 2
  const vx = b.minX - pad - (side - pad * 2 - b.width) / 2
  const vy = b.minY - pad - (side - pad * 2 - b.height) / 2
  return (
    <svg viewBox={`${vx} ${vy} ${side} ${side}`} width={size} height={size} aria-hidden="true" className="hand-glyph">
      <HandSvg points={points} width={5} showJoints={false} />
    </svg>
  )
})
