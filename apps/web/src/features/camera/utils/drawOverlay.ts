import { type CaptureFrame, HAND_CONNECTIONS } from "@senas/shared"

export interface OverlayColors {
  readonly bone: string
  readonly joint: string
  readonly anchor: string
}

/** Dibuja el esqueleto de las manos (y anclas corporales) sobre un canvas del tamaño del video. */
export const drawOverlay = (ctx: CanvasRenderingContext2D, frame: CaptureFrame | null, colors: OverlayColors): void => {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  if (!frame) return
  const unit = Math.max(1.5, Math.min(width, height) / 220)

  for (const hand of frame.hands) {
    const pts = hand.landmarks
    ctx.lineWidth = unit * 1.6
    ctx.lineCap = "round"
    ctx.strokeStyle = colors.bone
    ctx.beginPath()
    for (const [a, b] of HAND_CONNECTIONS) {
      const p = pts[a]
      const q = pts[b]
      if (!p || !q) continue
      ctx.moveTo(p.x * width, p.y * height)
      ctx.lineTo(q.x * width, q.y * height)
    }
    ctx.stroke()
    ctx.fillStyle = colors.joint
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      if (!p) continue
      // Las puntas de los dedos se dibujan más grandes.
      const r = (i % 4 === 0 && i > 0 ? 2.4 : 1.7) * unit
      ctx.beginPath()
      ctx.arc(p.x * width, p.y * height, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (frame.anchors) {
    const { nose, leftShoulder, rightShoulder } = frame.anchors
    ctx.strokeStyle = colors.anchor
    ctx.fillStyle = colors.anchor
    ctx.lineWidth = unit
    ctx.setLineDash([unit * 3, unit * 3])
    ctx.beginPath()
    ctx.moveTo(leftShoulder.x * width, leftShoulder.y * height)
    ctx.lineTo(rightShoulder.x * width, rightShoulder.y * height)
    ctx.moveTo((leftShoulder.x + rightShoulder.x) * 0.5 * width, (leftShoulder.y + rightShoulder.y) * 0.5 * height)
    ctx.lineTo(nose.x * width, nose.y * height)
    ctx.stroke()
    ctx.setLineDash([])
    for (const p of [nose, leftShoulder, rightShoulder]) {
      ctx.beginPath()
      ctx.arc(p.x * width, p.y * height, unit * 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
