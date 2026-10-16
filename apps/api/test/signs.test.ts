import { describe, expect, test } from "bun:test"
import { ALPHABET, LEXICON, STATIC_LETTERS } from "@senas/shared"
import { Effect, Exit, Layer } from "effect"
import { dominantHands, normalizeLabel, SampleStore, SignsService, sanitizeFrames } from "../src/modules/signs"
import { handOf, sequenceOf, staticSequence } from "./helpers"

const layer = () => SignsService.Live.pipe(Layer.provideMerge(SampleStore.InMemory()))
const run = <A, E>(eff: Effect.Effect<A, E, SignsService | SampleStore>) => Effect.runPromiseExit(Effect.provide(eff, layer()))
const ok = async <A, E>(eff: Effect.Effect<A, E, SignsService | SampleStore>) => {
  const exit = await run(eff)
  if (Exit.isFailure(exit)) throw new Error(`Se esperaba éxito: ${JSON.stringify(exit.cause)}`)
  return exit.value
}
const failTag = async <A, E>(eff: Effect.Effect<A, E, SignsService | SampleStore>) => {
  const exit = await run(eff)
  if (Exit.isSuccess(exit)) throw new Error("Se esperaba fallo")
  return (JSON.stringify(exit.cause).match(/"_tag":"(\w+Error)"/) ?? [])[1]
}

describe("utilidades", () => {
  test("normalizeLabel", () => {
    expect(normalizeLabel("  mi   seña ")).toBe("MI SEÑA")
  })

  test("sanitizeFrames descarta manos inválidas y frames vacíos", () => {
    const frames = [
      { t: 0, hands: [{ handedness: "Right" as const, landmarks: [] }] },
      { t: 40, hands: [handOf("A")] },
      { t: 80, hands: [] },
    ]
    expect(sanitizeFrames(frames)).toHaveLength(1)
  })

  test("dominantHands elige la lateralidad más frecuente", () => {
    const left = handOf("A", { mirror: true })
    const right = handOf("B")
    const hands = dominantHands([
      { t: 0, hands: [left] },
      { t: 1, hands: [left, right] },
      { t: 2, hands: [left] },
    ])
    expect(hands.every((h) => h.handedness === "Left")).toBe(true)
  })
})

describe("SignsService", () => {
  test("léxico y alfabeto", async () => {
    const lexicon = await ok(Effect.flatMap(SignsService, (s) => s.lexicon))
    expect(lexicon).toHaveLength(LEXICON.length)
    const amor = lexicon.find((e) => e.gloss === "AMOR")!
    expect(amor.twoHanded).toBe(true)
    expect(amor.location).toBe("chest")
    const alphabet = await ok(Effect.flatMap(SignsService, (s) => s.alphabet))
    expect(alphabet).toHaveLength(ALPHABET.length)
    expect(alphabet.find((l) => l.letter === "J")?.motion).toBe("j")
    expect(alphabet.find((l) => l.letter === "Ñ")).toBeDefined()
  })

  test.each(STATIC_LETTERS.map((l) => l.letter))("clasifica la letra estática %s", async (letter) => {
    const r = await ok(Effect.flatMap(SignsService, (s) => s.classifyHand(handOf(letter, { rotation: { tilt: 5 } }))))
    expect(r.label).toBe(letter)
    expect(r.confidence).toBeGreaterThan(0.5)
    expect(r.topK.length).toBeLessThanOrEqual(5)
    expect(r.features.length).toBeGreaterThan(20)
  })

  test("clasifica con la mano izquierda (espejo)", async () => {
    const r = await ok(Effect.flatMap(SignsService, (s) => s.classifyHand(handOf("L", { mirror: true }))))
    expect(r.label).toBe("L")
  })

  test("landmarks incompletos → ValidationError", async () => {
    const hand = handOf("A")
    expect(await failTag(Effect.flatMap(SignsService, (s) => s.classifyHand({ ...hand, landmarks: hand.landmarks.slice(0, 20) })))).toBe(
      "ValidationError",
    )
    const nan = { ...hand, landmarks: hand.landmarks.map((p, i) => (i === 3 ? { ...p, x: Number.NaN } : p)) }
    expect(await failTag(Effect.flatMap(SignsService, (s) => s.classifyHand(nan)))).toBe("ValidationError")
  })

  test("reconoce HOLA (mano plana en la frente moviéndose de lado)", async () => {
    const frames = sequenceOf("FLAT", (i) => ({ x: 0.4 + i * 0.012, y: 0.2 }))
    const r = await ok(Effect.flatMap(SignsService, (s) => s.recognize(frames)))
    expect(r.analysis.location).toBe("forehead")
    expect(r.analysis.motion).toBe("side")
    expect(r.best).toEqual(expect.objectContaining({ kind: "word", label: "HOLA" }))
  })

  test("reconoce una letra estática en secuencia", async () => {
    const r = await ok(Effect.flatMap(SignsService, (s) => s.recognize(staticSequence("B"))))
    expect(r.best).toEqual(expect.objectContaining({ kind: "letter", label: "B" }))
  })

  test("secuencia vacía o sin manos → UnrecognizableInputError", async () => {
    expect(await failTag(Effect.flatMap(SignsService, (s) => s.recognize([])))).toBe("UnrecognizableInputError")
    expect(await failTag(Effect.flatMap(SignsService, (s) => s.recognize([{ t: 0, hands: [] }])))).toBe("UnrecognizableInputError")
  })

  test("muestras de palabra: se guardan y se reconocen por DTW", async () => {
    const frames = sequenceOf("CLAW", (i) => ({ x: 0.3 + 0.02 * i, y: 0.5 + 0.01 * Math.sin(i) }))
    const r = await ok(
      Effect.gen(function* () {
        const signs = yield* SignsService
        const summary = yield* signs.addSample({ label: "mi perro", kind: "word", frames })
        const listed = yield* signs.listSamples
        const recognized = yield* signs.recognize(frames)
        return { summary, listed, recognized }
      }),
    )
    expect(r.summary).toEqual({ label: "MI PERRO", kind: "word", count: 1 })
    expect(r.listed).toEqual([{ label: "MI PERRO", kind: "word", count: 1 }])
    expect(r.recognized.best?.label).toBe("MI PERRO")
  })

  test("muestras de letra alimentan el k-NN", async () => {
    // Se calibra la forma "A" bajo la etiqueta "S"; las muestras de usuario tienen prioridad.
    const r = await ok(
      Effect.gen(function* () {
        const signs = yield* SignsService
        yield* signs.addSample({ label: "s", kind: "letter", frames: staticSequence("A", 5) })
        const store = yield* SampleStore
        const letters = yield* store.letterSamples
        const classified = yield* signs.classifyHand(handOf("A"))
        return { letters, classified }
      }),
    )
    expect(r.letters).toHaveLength(5)
    expect(r.letters.every((l) => l.label === "S" && l.source === "user")).toBe(true)
    expect(r.classified.label).toBe("S")
  })

  test("validaciones de muestras", async () => {
    expect(
      await failTag(Effect.flatMap(SignsService, (s) => s.addSample({ label: "   ", kind: "word", frames: staticSequence("A", 2) }))),
    ).toBe("ValidationError")
    expect(
      await failTag(Effect.flatMap(SignsService, (s) => s.addSample({ label: "X", kind: "word", frames: [{ t: 0, hands: [] }] }))),
    ).toBe("UnrecognizableInputError")
  })

  test("borrar muestras", async () => {
    const r = await ok(
      Effect.gen(function* () {
        const signs = yield* SignsService
        yield* signs.addSample({ label: "HOLA", kind: "word", frames: staticSequence("FLAT", 3) })
        yield* signs.deleteSample("hola")
        return yield* signs.listSamples
      }),
    )
    expect(r).toEqual([])
    expect(await failTag(Effect.flatMap(SignsService, (s) => s.deleteSample("NO-EXISTE")))).toBe("NotFoundError")
  })
})
