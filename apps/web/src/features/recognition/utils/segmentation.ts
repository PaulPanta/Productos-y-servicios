import { type CaptureFrame, type HandObservation, LM } from "@senas/shared"

/**
 * Segmentación automática de señas (función pura).
 * Se acumulan frames mientras hay manos visibles; el segmento termina cuando la mano queda quieta
 * durante `stillMs` o desaparece durante `lostMs`. Tras cerrar por quietud se pasa a "holding":
 * no se abre otro segmento hasta que la mano vuelva a moverse o desaparezca.
 */

export interface SegmenterConfig {
  /** Tiempo quieto para cerrar el segmento (ms). */
  readonly stillMs: number
  /** Velocidad (unidades de imagen/s) por debajo de la cual la mano se considera quieta. */
  readonly stillSpeed: number
  /** Velocidad para reabrir un segmento tras "holding". */
  readonly moveSpeed: number
  /** Tiempo sin manos para cerrar el segmento (ms). */
  readonly lostMs: number
  readonly minFrames: number
  readonly minDurationMs: number
  readonly maxFrames: number
}

export const DEFAULT_SEGMENTER_CONFIG: SegmenterConfig = {
  stillMs: 600,
  stillSpeed: 0.12,
  moveSpeed: 0.3,
  lostMs: 300,
  minFrames: 6,
  minDurationMs: 250,
  maxFrames: 150,
}

export type SegmenterPhase = "idle" | "capturing" | "holding"
export type SegmentEndReason = "still" | "lost" | "max"

export interface SegmenterState {
  readonly phase: SegmenterPhase
  readonly frames: readonly CaptureFrame[]
  readonly stillSince: number | null
  readonly lastSeen: number | null
  readonly lastCenter: { readonly x: number; readonly y: number } | null
  readonly lastT: number | null
  /** Velocidad suavizada (EMA). */
  readonly speed: number
}

export interface SegmenterStep {
  readonly state: SegmenterState
  readonly segment: readonly CaptureFrame[] | null
  readonly reason: SegmentEndReason | null
}

export const initialSegmenterState: SegmenterState = {
  phase: "idle",
  frames: [],
  stillSince: null,
  lastSeen: null,
  lastCenter: null,
  lastT: null,
  speed: 0,
}

/** Mano dominante: la derecha si existe, si no la primera. */
export const dominantHand = (frame: CaptureFrame): HandObservation | undefined =>
  frame.hands.find((h) => h.handedness === "Right") ?? frame.hands[0]

export const handCenter = (hand: HandObservation) => {
  const w = hand.landmarks[LM.WRIST]
  const m = hand.landmarks[LM.MIDDLE_MCP]
  return { x: ((w?.x ?? 0) + (m?.x ?? 0)) / 2, y: ((w?.y ?? 0) + (m?.y ?? 0)) / 2 }
}

const isValidSegment = (frames: readonly CaptureFrame[], c: SegmenterConfig): boolean => {
  if (frames.length < c.minFrames) return false
  const first = frames[0]
  const last = frames[frames.length - 1]
  return !!first && !!last && last.t - first.t >= c.minDurationMs
}

const step = (
  state: SegmenterState,
  segment: readonly CaptureFrame[] | null = null,
  reason: SegmentEndReason | null = null,
): SegmenterStep => ({
  state,
  segment,
  reason,
})

export const stepSegmenter = (
  state: SegmenterState,
  frame: CaptureFrame,
  config: SegmenterConfig = DEFAULT_SEGMENTER_CONFIG,
): SegmenterStep => {
  const hand = dominantHand(frame)

  if (!hand) {
    const gone = state.lastSeen !== null && frame.t - state.lastSeen >= config.lostMs
    if (!gone) return step({ ...state, lastT: frame.t })
    const reset: SegmenterState = { ...initialSegmenterState, lastT: frame.t }
    if (state.phase === "capturing" && isValidSegment(state.frames, config)) return step(reset, state.frames, "lost")
    return step(reset)
  }

  const center = handCenter(hand)
  const dt = state.lastT !== null ? (frame.t - state.lastT) / 1000 : 0
  const instant = state.lastCenter && dt > 0 ? Math.hypot(center.x - state.lastCenter.x, center.y - state.lastCenter.y) / dt : 0
  const speed = state.lastCenter ? state.speed * 0.5 + instant * 0.5 : 0
  const base = { lastSeen: frame.t, lastCenter: center, lastT: frame.t, speed }

  switch (state.phase) {
    case "idle":
      return step({ ...base, phase: "capturing", frames: [frame], stillSince: null })

    case "holding":
      if (speed >= config.moveSpeed) return step({ ...base, phase: "capturing", frames: [frame], stillSince: null })
      return step({ ...state, ...base })

    case "capturing": {
      const frames = [...state.frames, frame]
      const stillSince = speed < config.stillSpeed ? (state.stillSince ?? frame.t) : null
      const next: SegmenterState = { ...base, phase: "capturing", frames, stillSince }
      const holding: SegmenterState = { ...base, phase: "holding", frames: [], stillSince: null }
      if (stillSince !== null && frame.t - stillSince >= config.stillMs && isValidSegment(frames, config))
        return step(holding, frames, "still")
      if (frames.length >= config.maxFrames) return step(holding, frames, "max")
      return step(next)
    }
  }
}

/** Reduce una secuencia a como máximo `max` frames equiespaciados (payload más ligero). */
export const downsampleFrames = <T>(frames: readonly T[], max = 60): T[] => {
  if (frames.length <= max) return [...frames]
  const out: T[] = []
  const stepSize = (frames.length - 1) / (max - 1)
  for (let i = 0; i < max; i++) {
    const f = frames[Math.round(i * stepSize)]
    if (f !== undefined) out.push(f)
  }
  return out
}
