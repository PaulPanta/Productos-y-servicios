import type { CaptureFrame, Vec3 } from "@senas/shared"
import { describe, expect, it } from "vitest"
import {
  DEFAULT_SEGMENTER_CONFIG,
  downsampleFrames,
  initialSegmenterState,
  type SegmentEndReason,
  type SegmenterState,
  stepSegmenter,
} from "./segmentation"

const hand = (x: number, y: number) => ({
  handedness: "Right" as const,
  landmarks: Array.from({ length: 21 }, (_, i): Vec3 => ({ x: x + (i % 5) * 0.01, y: y - Math.floor(i / 5) * 0.02, z: 0 })),
})

const frame = (t: number, pos: { x: number; y: number } | null): CaptureFrame => ({ t, hands: pos ? [hand(pos.x, pos.y)] : [] })

/** Ejecuta el segmentador sobre una secuencia y devuelve los segmentos emitidos. */
const run = (frames: CaptureFrame[], state: SegmenterState = initialSegmenterState) => {
  const out: { reason: SegmentEndReason; frames: number; at: number }[] = []
  let s = state
  for (const f of frames) {
    const r = stepSegmenter(s, f)
    s = r.state
    if (r.segment && r.reason) out.push({ reason: r.reason, frames: r.segment.length, at: f.t })
  }
  return { segments: out, state: s }
}

const DT = 33
const moving = (t0: number, n: number) => Array.from({ length: n }, (_, i) => frame(t0 + i * DT, { x: 0.3 + i * 0.02, y: 0.5 }))
const still = (t0: number, n: number, x = 0.5) => Array.from({ length: n }, (_, i) => frame(t0 + i * DT, { x, y: 0.5 }))
const empty = (t0: number, n: number) => Array.from({ length: n }, (_, i) => frame(t0 + i * DT, null))

describe("stepSegmenter", () => {
  it("sin manos no emite nada y permanece en idle", () => {
    const { segments, state } = run(empty(0, 30))
    expect(segments).toHaveLength(0)
    expect(state.phase).toBe("idle")
  })

  it("abre un segmento al aparecer la mano", () => {
    const { state } = run(moving(0, 3))
    expect(state.phase).toBe("capturing")
    expect(state.frames).toHaveLength(3)
  })

  it("cierra por quietud tras ~600 ms y pasa a holding", () => {
    const mv = moving(0, 10)
    const last = mv.at(-1)!
    const st = still(last.t + DT, 30, 0.3 + 9 * 0.02)
    const { segments, state } = run([...mv, ...st])
    expect(segments).toHaveLength(1)
    expect(segments[0]!.reason).toBe("still")
    // Debe cerrar después de ≥600 ms quieta, no antes.
    expect(segments[0]!.at - (last.t + DT)).toBeGreaterThanOrEqual(DEFAULT_SEGMENTER_CONFIG.stillMs - DT)
    expect(state.phase).toBe("holding")
  })

  it("no emite segmentos repetidos mientras la mano sigue quieta", () => {
    const { segments } = run([...moving(0, 10), ...still(330, 120, 0.48)])
    expect(segments).toHaveLength(1)
  })

  it("reabre tras moverse de nuevo desde holding", () => {
    const seq = [...moving(0, 10), ...still(330, 30, 0.48)]
    const t = seq.at(-1)!.t + DT
    const again = Array.from({ length: 10 }, (_, i) => frame(t + i * DT, { x: 0.48 - i * 0.03, y: 0.5 }))
    const settle = still(t + 10 * DT, 30, 0.48 - 9 * 0.03)
    const { segments } = run([...seq, ...again, ...settle])
    expect(segments).toHaveLength(2)
  })

  it("cierra por desaparición de la mano (lost)", () => {
    const { segments, state } = run([...moving(0, 15), ...empty(15 * DT, 15)])
    expect(segments).toHaveLength(1)
    expect(segments[0]!.reason).toBe("lost")
    expect(segments[0]!.frames).toBe(15)
    expect(state.phase).toBe("idle")
  })

  it("descarta segmentos demasiado cortos", () => {
    const { segments } = run([...moving(0, 3), ...empty(100, 20)])
    expect(segments).toHaveLength(0)
  })

  it("tolera huecos breves sin cerrar el segmento", () => {
    const { segments, state } = run([...moving(0, 8), ...empty(8 * DT, 3), ...moving(11 * DT, 4)])
    expect(segments).toHaveLength(0)
    expect(state.phase).toBe("capturing")
  })

  it("corta segmentos que exceden maxFrames", () => {
    const frames = Array.from({ length: 200 }, (_, i) => frame(i * DT, { x: 0.5 + Math.sin(i / 2) * 0.1, y: 0.5 }))
    const { segments } = run(frames)
    expect(segments[0]?.reason).toBe("max")
    expect(segments[0]?.frames).toBe(DEFAULT_SEGMENTER_CONFIG.maxFrames)
  })
})

describe("downsampleFrames", () => {
  it("conserva primero y último y limita la cantidad", () => {
    const arr = Array.from({ length: 200 }, (_, i) => i)
    const out = downsampleFrames(arr, 60)
    expect(out).toHaveLength(60)
    expect(out[0]).toBe(0)
    expect(out.at(-1)).toBe(199)
  })
  it("no modifica secuencias cortas", () => {
    expect(downsampleFrames([1, 2, 3], 60)).toEqual([1, 2, 3])
  })
})
