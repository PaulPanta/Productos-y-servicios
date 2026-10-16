import type { SignToken } from "@senas/shared"
import { describe, expect, it } from "vitest"
import { buildTimeline, findSegmentIndex, keyPose, lerpPose, sampleTimeline } from "./timeline"

const tokens: SignToken[] = [
  { type: "sign", word: "hola", gloss: "HOLA" },
  { type: "fingerspell", word: "Ana", letters: ["A", "N", "A"] },
]

describe("buildTimeline", () => {
  it("crea reposo inicial/final, una seña y una letra por segmento", () => {
    const tl = buildTimeline(tokens)
    const kinds = tl.segments.map((s) => s.kind)
    expect(kinds).toEqual(["rest", "sign", "letter", "letter", "letter", "rest"])
    expect(tl.tokenCount).toBe(2)
    expect(tl.segments.at(-1)?.end).toBe(tl.duration)
  })

  it("los segmentos son crecientes y no se solapan", () => {
    const tl = buildTimeline(tokens)
    for (let i = 1; i < tl.segments.length; i++) {
      const prev = tl.segments[i - 1]!
      const seg = tl.segments[i]!
      expect(seg.start).toBeGreaterThanOrEqual(prev.end)
      expect(seg.end).toBeGreaterThan(seg.start)
    }
  })

  it("respeta la duración del léxico y ~450 ms por letra", () => {
    const tl = buildTimeline(tokens, { letterMs: 450, letterTransitionMs: 130, wordGapMs: 0 })
    const sign = tl.segments[1]!
    expect(sign.end - sign.start).toBeCloseTo(900) // HOLA.durationMs
    const [l1, l2] = [tl.segments[3]!, tl.segments[4]!]
    expect(l2.end - l1.end).toBeCloseTo(450)
    expect(l1.dominant.location).toBe("fingerspell")
  })

  it("deletrea las glosas que el avatar no conoce", () => {
    const tl = buildTimeline([{ type: "sign", word: "sol", gloss: "SOL-DESCONOCIDO" }])
    expect(tl.segments.filter((s) => s.kind === "letter").map((s) => s.label)).toEqual(["S", "O", "L"])
  })

  it("asigna movimiento a letras dinámicas", () => {
    const tl = buildTimeline([{ type: "fingerspell", word: "jz", letters: ["J", "Z"] }])
    expect(tl.segments.filter((s) => s.kind === "letter").map((s) => s.dominant.motion)).toEqual(["j", "z"])
  })

  it("incluye la mano débil en señas a dos manos", () => {
    const tl = buildTimeline([{ type: "sign", word: "casa", gloss: "CASA" }])
    expect(tl.segments[1]?.weak?.shape).toBe("FLAT")
  })
})

describe("sampleTimeline", () => {
  const tl = buildTimeline(tokens)

  it("devuelve el subtítulo del segmento activo", () => {
    const sign = tl.segments[1]!
    const frame = sampleTimeline(tl, (sign.start + sign.end) / 2)
    expect(frame.caption).toMatchObject({ kind: "sign", label: "HOLA", tokenIndex: 0 })
    expect(frame.dominant.points).toHaveLength(21)
  })

  it("durante la transición anuncia el siguiente segmento e interpola", () => {
    const prev = tl.segments[2]!
    const next = tl.segments[3]!
    const mid = (prev.end + next.start) / 2
    const frame = sampleTimeline(tl, mid)
    expect(frame.caption).toMatchObject({ kind: "letter", label: "N", letterIndex: 1 })
    const a = sampleTimeline(tl, prev.end).dominant.center
    const b = sampleTimeline(tl, next.start).dominant.center
    const c = frame.dominant.center
    expect(c.x).toBeGreaterThanOrEqual(Math.min(a.x, b.x) - 1e-6)
    expect(c.x).toBeLessThanOrEqual(Math.max(a.x, b.x) + 1e-6)
  })

  it("reposo sin subtítulo al inicio y progreso 0..1", () => {
    expect(sampleTimeline(tl, 0).caption).toBeNull()
    expect(sampleTimeline(tl, 0).progress).toBe(0)
    expect(sampleTimeline(tl, tl.duration + 500).progress).toBe(1)
    expect(sampleTimeline(tl, tl.duration).caption).toBeNull()
  })

  it("es continua: frames cercanos producen poses cercanas", () => {
    for (let t = 0; t < tl.duration; t += 37) {
      const a = sampleTimeline(tl, t).dominant.center
      const b = sampleTimeline(tl, t + 5).dominant.center
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12)
    }
  })

  it("timeline vacío: avatar en reposo", () => {
    const empty = buildTimeline([])
    const f = sampleTimeline(empty, 100)
    expect(f.caption).toBeNull()
    expect(f.weak.points).toHaveLength(21)
  })

  it("findSegmentIndex localiza por búsqueda binaria", () => {
    const sign = tl.segments[1]!
    expect(findSegmentIndex(tl, sign.start + 1)).toBe(1)
    expect(findSegmentIndex(tl, sign.start - 1)).toBe(1)
    expect(findSegmentIndex(tl, 0)).toBe(0)
  })

  it("lerpPose en t=0 y t=1 devuelve los extremos", () => {
    const a = keyPose({ shape: "A", location: "chin", motion: "none" }, 0, "dominant")
    const b = keyPose({ shape: "B", location: "chest", motion: "none" }, 0, "dominant")
    expect(lerpPose(a, b, 0).center).toEqual(a.center)
    expect(lerpPose(a, b, 1).center).toEqual(b.center)
    expect(lerpPose(a, b, 1).points[8]?.y).toBeCloseTo(b.points[8]!.y)
  })

  it("la mano débil se refleja respecto al centro", () => {
    const d = keyPose({ shape: "FLAT", location: "neutral", motion: "none" }, 0, "dominant")
    const w = keyPose({ shape: "FLAT", location: "neutral", motion: "none" }, 0, "weak")
    expect(d.center.x + w.center.x).toBeCloseTo(400)
  })
})
