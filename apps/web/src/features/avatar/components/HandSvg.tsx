import { memo } from "react"
import { handDrawOrder, type ProjectedPoint } from "../utils/projection"

interface HandSvgProps {
  readonly points: readonly ProjectedPoint[]
  /** Grosor de los dedos en px. */
  readonly width: number
  readonly showJoints?: boolean
}

const toPath = (points: readonly ProjectedPoint[], indices: readonly number[], close = false): string => {
  const parts = indices.map((i, k) => {
    const p = points[i]
    return p ? `${k === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}` : ""
  })
  return parts.join(" ") + (close ? " Z" : "")
}

/** Índices de landmark con articulación visible (todos menos la muñeca, 0). */
const JOINT_IDS: readonly number[] = Array.from({ length: 20 }, (_, k) => k + 1)

/** Dibuja una mano proyectada (palma + dedos ordenados por profundidad). */
export const HandSvg = memo(function HandSvg({ points, width, showJoints = true }: HandSvgProps) {
  if (points.length < 21) return null
  const parts = handDrawOrder(points)
  return (
    <g className="avatar-hand">
      {parts.map((part) =>
        part.kind === "palm" ? (
          <path
            key="palm"
            d={toPath(points, part.indices, true)}
            className="avatar-hand__palm"
            strokeWidth={width * 0.9}
            strokeLinejoin="round"
          />
        ) : (
          <g key={part.indices[0]}>
            <path d={toPath(points, part.indices)} className="avatar-hand__finger-outline" strokeWidth={width + 2.4} />
            <path d={toPath(points, part.indices)} className="avatar-hand__finger" strokeWidth={width} />
          </g>
        ),
      )}
      {showJoints &&
        JOINT_IDS.map((id) => {
          const p = points[id]
          return p ? <circle key={id} cx={p.x} cy={p.y} r={Math.max(1.1, width * 0.16)} className="avatar-hand__joint" /> : null
        })}
    </g>
  )
})
