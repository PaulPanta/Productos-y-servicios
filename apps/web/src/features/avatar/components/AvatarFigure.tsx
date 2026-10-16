import { useId } from "react"
import { AVATAR_VIEWBOX, BODY } from "../utils/body"
import { type ArmRig, rigAvatar } from "../utils/rig"
import type { AvatarFrame } from "../utils/timeline"
import { HandSvg } from "./HandSvg"

interface AvatarFigureProps {
  readonly frame: AvatarFrame
  readonly title: string
  readonly showJoints?: boolean
}

function Arm({ rig, scale }: { readonly rig: ArmRig; readonly scale: number }) {
  const { shoulder, elbow, wrist } = rig
  return (
    <g className="avatar-arm">
      <path
        d={`M${shoulder.x} ${shoulder.y} L${elbow.x.toFixed(1)} ${elbow.y.toFixed(1)} L${wrist.x.toFixed(1)} ${wrist.y.toFixed(1)}`}
        className="avatar-arm__outline"
        strokeWidth={31}
      />
      <path
        d={`M${shoulder.x} ${shoulder.y} L${elbow.x.toFixed(1)} ${elbow.y.toFixed(1)}`}
        className="avatar-arm__upper"
        strokeWidth={27}
      />
      <path
        d={`M${elbow.x.toFixed(1)} ${elbow.y.toFixed(1)} L${wrist.x.toFixed(1)} ${wrist.y.toFixed(1)}`}
        className="avatar-arm__fore"
        strokeWidth={22}
      />
      <circle cx={wrist.x} cy={wrist.y} r={7.5 * scale} className="avatar-arm__wrist" />
    </g>
  )
}

/** Figura humanoide estilizada en SVG; las manos se dibujan desde el modelo paramétrico compartido. */
export function AvatarFigure({ frame, title, showJoints = false }: AvatarFigureProps) {
  const titleId = useId()
  const rig = rigAvatar(frame)
  const { head } = BODY
  const fingerWidth = (s: number) => BODY.palm * 0.25 * s
  return (
    <svg
      viewBox={`0 0 ${AVATAR_VIEWBOX.width} ${AVATAR_VIEWBOX.height}`}
      className="avatar-figure"
      role="img"
      aria-labelledby={titleId}
      preserveAspectRatio="xMidYMid meet"
    >
      <title id={titleId}>{title}</title>
      <rect x="0" y="0" width={AVATAR_VIEWBOX.width} height={AVATAR_VIEWBOX.height} rx="22" className="avatar-bg" />
      <circle cx="200" cy="200" r="150" className="avatar-halo" />

      {/* Torso */}
      <path d="M126 194 Q200 174 274 194 Q308 204 314 244 L326 460 L74 460 L86 244 Q92 204 126 194 Z" className="avatar-torso" />
      <path d="M176 186 L200 222 L224 186" className="avatar-collar" />
      {/* Cuello */}
      <rect x="183" y="140" width="34" height="56" rx="13" className="avatar-neck" />
      {/* Orejas */}
      <ellipse cx={head.cx - head.rx + 2} cy="110" rx="8" ry="12" className="avatar-skin" />
      <ellipse cx={head.cx + head.rx - 2} cy="110" rx="8" ry="12" className="avatar-skin" />
      {/* Cabeza */}
      <ellipse cx={head.cx} cy={head.cy} rx={head.rx} ry={head.ry} className="avatar-skin" />
      <path d="M152 104 Q146 42 200 40 Q256 42 248 104 Q244 74 214 66 Q186 76 160 78 Q154 88 152 104 Z" className="avatar-hair" />
      {/* Cara */}
      <path d="M174 94 Q183 89 192 94" className="avatar-brow" />
      <path d="M208 94 Q217 89 226 94" className="avatar-brow" />
      <ellipse cx="183" cy="106" rx="4" ry="4.6" className="avatar-eye" />
      <ellipse cx="217" cy="106" rx="4" ry="4.6" className="avatar-eye" />
      <path d="M200 112 Q196 124 202 126" className="avatar-nose" />
      <path d="M186 136 Q200 146 214 136" className="avatar-mouth" />
      <ellipse cx="172" cy="124" rx="8" ry="4.5" className="avatar-cheek" />
      <ellipse cx="228" cy="124" rx="8" ry="4.5" className="avatar-cheek" />

      {/* Brazo y mano débil (detrás), luego la dominante */}
      <Arm rig={rig.weak} scale={frame.weak.scale} />
      <HandSvg points={rig.weak.hand} width={fingerWidth(frame.weak.scale)} showJoints={showJoints} />
      <Arm rig={rig.dominant} scale={frame.dominant.scale} />
      <HandSvg points={rig.dominant.hand} width={fingerWidth(frame.dominant.scale)} showJoints={showJoints} />
    </svg>
  )
}
