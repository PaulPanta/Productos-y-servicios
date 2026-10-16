import { describe, expect, it } from "vitest"
import { buildTimeline } from "../utils/timeline"
import { frozenPoseFromSearch } from "./clock"
import { handKey3D, nonManualFor, sampleTimeline3D } from "./pose3d"

describe("sampleTimeline3D", () => {
  const timeline = buildTimeline([
    { type: "sign", word: "hola", gloss: "HOLA" },
    { type: "fingerspell", word: "ana", letters: ["A", "N", "A"] },
  ])

  it("en reposo usa la clave de reposo con peso 1", () => {
    const f = sampleTimeline3D(timeline, 0)
    expect(f.dominant).toHaveLength(1)
    expect(f.dominant[0]?.key.location).toBe("rest")
  })

  it("durante una transición mezcla dos claves cuyos pesos suman 1", () => {
    const seg = timeline.segments[1]
    if (!seg) throw new Error("sin segmento")
    const prevEnd = timeline.segments[0]?.end ?? 0
    const f = sampleTimeline3D(timeline, (prevEnd + seg.start) / 2)
    expect(f.dominant).toHaveLength(2)
    expect((f.dominant[0]?.weight ?? 0) + (f.dominant[1]?.weight ?? 0)).toBeCloseTo(1)
    expect(f.dominant[1]?.key.location).toBe("forehead")
  })

  it("las letras se ubican en la zona de deletreo", () => {
    const letter = timeline.segments.find((s) => s.kind === "letter")
    if (!letter) throw new Error("sin letra")
    const f = sampleTimeline3D(timeline, letter.start + 10)
    expect(f.dominant[0]?.key).toMatchObject({ shape: "A", location: "fingerspell" })
  })

  it("la mano débil refleja el desplazamiento lateral", () => {
    const d = handKey3D({ shape: "FLAT", location: "neutral", motion: "side" }, 1, "dominant")
    const w = handKey3D({ shape: "FLAT", location: "neutral", motion: "side" }, 1, "weak")
    expect(d.offset.x).toBeLessThan(0)
    expect(w.offset.x).toBeCloseTo(-d.offset.x)
  })
})

describe("rasgos no manuales", () => {
  const seg = (label: string) => ({
    kind: "sign" as const,
    label,
    word: label.toLowerCase(),
    tokenIndex: 0,
    start: 0,
    end: 100,
    dominant: { shape: "FLAT", location: "neutral" as const, motion: "none" as const },
    weak: null,
  })

  it("alegría en saludos y agradecimientos, tristeza en TRISTE", () => {
    expect(nonManualFor(seg("GRACIAS"), 0.5).happy).toBeGreaterThan(0.3)
    expect(nonManualFor(seg("TRISTE"), 0.5).sad).toBeGreaterThan(0.5)
  })

  it("preguntas: cabeza inclinada y mirada elevada", () => {
    const f = nonManualFor(seg("DONDE"), 0.5)
    expect(f.headTilt).toBeGreaterThan(0)
    expect(f.headPitch).toBeLessThan(0)
    expect(f.surprised).toBeGreaterThan(0)
  })

  it("vocaliza sutilmente durante la seña", () => {
    const f = nonManualFor(seg("CASA"), 0.4)
    expect(f.aa + f.oh).toBeGreaterThan(0.05)
    expect(f.aa).toBeLessThan(0.5)
  })
})

describe("pose congelada (?pose=)", () => {
  it("reconoce reposo, letras y señas", () => {
    expect(frozenPoseFromSearch("?pose=reposo")?.timeline.tokenCount).toBe(0)
    expect(frozenPoseFromSearch("?pose=a")?.timeline.segments[1]?.label).toBe("A")
    expect(frozenPoseFromSearch("?pose=YO")?.timeline.segments[1]?.label).toBe("YO")
    expect(frozenPoseFromSearch("")).toBeNull()
  })
})
