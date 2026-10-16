import { describe, expect, test } from "bun:test"
import {
  ALL_SHAPES,
  ALPHABET,
  type CaptureFrame,
  classify,
  detectMotion,
  dtwDistance,
  extractFeatures,
  FEATURE_SIZE,
  type HandShape,
  LEXICON,
  letterTemplates,
  normalizeLandmarks,
  recognizeSequence,
  STATIC_LETTERS,
  shapeTemplates,
  spellWord,
  synthesizeHandImage,
} from "../src"

const hand = (shape: HandShape, x = 0.5, y = 0.6, size = 0.15, mirror = false) =>
  synthesizeHandImage(shape, { wrist: { x, y }, size, mirror })

describe("síntesis y vectorización", () => {
  test("genera 21 landmarks finitos para cada configuración", () => {
    for (const s of Object.values(ALL_SHAPES)) {
      const lm = hand(s)
      expect(lm).toHaveLength(21)
      expect(lm.every((p) => Number.isFinite(p.x + p.y + p.z))).toBe(true)
    }
  })

  test("normalizeLandmarks produce 63 valores con la muñeca en el origen", () => {
    const v = normalizeLandmarks(hand(ALL_SHAPES.B!))
    expect(v).toHaveLength(63)
    expect(v.slice(0, 3).every((n) => Math.abs(n) < 1e-9)).toBe(true)
    // El MCP medio queda a una "palma" sobre el eje y.
    expect(v[9 * 3 + 1]).toBeCloseTo(1, 5)
  })

  test("las características son invariantes a escala, traslación y espejo", () => {
    const a = extractFeatures(hand(ALL_SHAPES.L!, 0.3, 0.5, 0.1))
    const b = extractFeatures(hand(ALL_SHAPES.L!, 0.7, 0.8, 0.25, true))
    expect(a).toHaveLength(FEATURE_SIZE)
    a.forEach((v, i) => {
      expect(v).toBeCloseTo(b[i]!, 6)
    })
  })

  test("un puño tiene más flexión que una mano abierta", () => {
    const fist = extractFeatures(hand(ALL_SHAPES.S!))
    const open = extractFeatures(hand(ALL_SHAPES.B!))
    expect(fist[3]!).toBeGreaterThan(open[3]! + 0.3) // index.pip
  })
})

describe("clasificador k-NN", () => {
  const samples = letterTemplates()

  test("reconoce todas las letras estáticas con variaciones de orientación", () => {
    for (const l of STATIC_LETTERS) {
      const lm = synthesizeHandImage(l.shape, { wrist: { x: 0.4, y: 0.6 }, size: 0.2, rotation: { tilt: 6, pitch: -10, roll: 12 } })
      expect(classify(extractFeatures(lm), samples).label).toBe(l.letter)
    }
  })

  test("rechaza vectores lejanos de cualquier clase", () => {
    const r = classify(new Array(FEATURE_SIZE).fill(5), samples)
    expect(r.label).toBeNull()
  })

  test("las muestras de usuario tienen prioridad sobre las plantillas", () => {
    const f = extractFeatures(hand(ALL_SHAPES.A!))
    const r = classify(f, [...samples, { label: "MI-SEÑA", features: f, source: "user" }])
    expect(r.label).toBe("MI-SEÑA")
  })

  test("sin muestras devuelve resultado vacío", () => {
    expect(classify([1, 2], []).label).toBeNull()
  })
})

describe("deletreo", () => {
  test("respeta dígrafos, Ñ y acentos", () => {
    expect(spellWord("Llorar")).toEqual(["LL", "O", "R", "A", "R"])
    expect(spellWord("perro")).toEqual(["P", "E", "RR", "O"])
    expect(spellWord("Ñandú")).toEqual(["Ñ", "A", "N", "D", "U"])
    expect(spellWord("José 2")).toEqual(["J", "O", "S", "E"])
  })

  test("el alfabeto cubre 29 unidades y el léxico tiene formas válidas", () => {
    expect(ALPHABET).toHaveLength(29)
    for (const s of LEXICON) {
      expect(ALL_SHAPES[s.dominant.shape]).toBeDefined()
      if (s.weak) expect(ALL_SHAPES[s.weak.shape]).toBeDefined()
    }
  })
})

const track = (shape: HandShape, path: (t: number) => { x: number; y: number; size?: number }, n = 20): CaptureFrame[] =>
  Array.from({ length: n }, (_, i) => {
    const p = path(i / (n - 1))
    return { t: i * 50, hands: [{ handedness: "Right" as const, landmarks: hand(shape, p.x, p.y, p.size ?? 0.15) }] }
  })

describe("secuencias", () => {
  test("detecta movimientos básicos", () => {
    const h = (frames: CaptureFrame[]) => frames.map((f) => f.hands[0]!)
    expect(detectMotion(h(track(ALL_SHAPES.B!, () => ({ x: 0.5, y: 0.6 }))))).toBe("none")
    expect(detectMotion(h(track(ALL_SHAPES.B!, (t) => ({ x: 0.3 + 0.4 * t, y: 0.6 }))))).toBe("side")
    expect(detectMotion(h(track(ALL_SHAPES.B!, (t) => ({ x: 0.5, y: 0.4 + 0.3 * t }))))).toBe("down")
    expect(detectMotion(h(track(ALL_SHAPES.B!, (t) => ({ x: 0.5 + 0.08 * Math.sin(t * Math.PI * 6), y: 0.6 }))))).toMatch(/shake|wave/)
    expect(
      detectMotion(
        h(track(ALL_SHAPES.B!, (t) => ({ x: 0.5 + 0.1 * Math.cos(t * 2 * Math.PI), y: 0.6 + 0.1 * Math.sin(t * 2 * Math.PI) }))),
      ),
    ).toBe("circle")
  })

  test("reconoce una letra estática a partir de una secuencia quieta", () => {
    const r = recognizeSequence(
      track(ALL_SHAPES.L!, () => ({ x: 0.5, y: 0.6 })),
      { shapeSamples: shapeTemplates() },
    )
    expect(r.best?.kind).toBe("letter")
    expect(r.best?.label).toBe("L")
  })

  test("reconoce NO (índice con movimiento lateral repetido)", () => {
    const frames = track(ALL_SHAPES.POINT!, (t) => ({ x: 0.5 + 0.05 * Math.sin(t * Math.PI * 6), y: 0.75 }))
    const r = recognizeSequence(frames, { shapeSamples: shapeTemplates() })
    expect(r.candidates.map((c) => c.label)).toContain("NO")
  })

  test("DTW es cero para secuencias idénticas y usa grabaciones del usuario", () => {
    const frames = track(ALL_SHAPES.Y!, (t) => ({ x: 0.5 + 0.2 * t, y: 0.5 }))
    const feats = frames.map((f) => extractFeatures(f.hands[0]!.landmarks))
    expect(dtwDistance(feats, feats)).toBe(0)
    const r = recognizeSequence(frames, {
      shapeSamples: shapeTemplates(),
      userSequences: [{ label: "TELEFONO", kind: "word", features: feats }],
    })
    expect(r.best?.label).toBe("TELEFONO")
  })
})
