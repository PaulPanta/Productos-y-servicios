import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Exit, Layer } from "effect"
import { type SampleData, SampleStore, summarize } from "../src/modules/signs"
import { AppConfig } from "../src/shared/config"

const seq = (label: string, kind: "letter" | "word" = "word") => ({
  label,
  kind,
  features: [
    [0.1, 0.2],
    [0.3, 0.4],
  ],
})
const feat = (label: string) => ({ label, features: [0.1, 0.2], source: "user" as const })

const withStore = <A, E>(eff: Effect.Effect<A, E, SampleStore>, layer: Layer.Layer<SampleStore, unknown> = SampleStore.InMemory()) =>
  Effect.runPromiseExit(Effect.provide(eff, layer))

describe("SampleStore (memoria)", () => {
  test("agregar, listar y borrar", async () => {
    const exit = await withStore(
      Effect.gen(function* () {
        const store = yield* SampleStore
        const a = yield* store.add(seq("A", "letter"), [feat("A"), feat("A")])
        const b = yield* store.add(seq("A", "letter"), [feat("A")])
        yield* store.add(seq("HOLA"), [])
        const listed = yield* store.summaries
        const letters = yield* store.letterSamples
        yield* store.remove("A")
        const afterDelete = yield* store.summaries
        const lettersAfter = yield* store.letterSamples
        return { a, b, listed, letters, afterDelete, lettersAfter }
      }),
    )
    expect(Exit.isSuccess(exit)).toBe(true)
    if (!Exit.isSuccess(exit)) return
    const v = exit.value
    expect(v.a).toEqual({ label: "A", kind: "letter", count: 1 })
    expect(v.b).toEqual({ label: "A", kind: "letter", count: 2 })
    expect(v.listed).toEqual([
      { label: "A", kind: "letter", count: 2 },
      { label: "HOLA", kind: "word", count: 1 },
    ])
    expect(v.letters).toHaveLength(3)
    expect(v.afterDelete).toEqual([{ label: "HOLA", kind: "word", count: 1 }])
    expect(v.lettersAfter).toHaveLength(0)
  })

  test("borrar una etiqueta inexistente → NotFoundError", async () => {
    const exit = await withStore(Effect.flatMap(SampleStore, (s) => s.remove("NADA")))
    expect(Exit.isFailure(exit) && JSON.stringify(exit.cause)).toContain("NotFoundError")
  })

  test("acepta datos iniciales", async () => {
    const initial: SampleData = { sequences: [seq("X")], letters: [] }
    const exit = await withStore(
      Effect.flatMap(SampleStore, (s) => s.summaries),
      SampleStore.InMemory(initial),
    )
    expect(Exit.isSuccess(exit) && exit.value).toEqual([{ label: "X", kind: "word", count: 1 }])
  })

  test("summarize agrupa por etiqueta y tipo", () => {
    expect(summarize({ sequences: [seq("B"), seq("A", "letter"), seq("B")], letters: [] })).toEqual([
      { label: "A", kind: "letter", count: 1 },
      { label: "B", kind: "word", count: 2 },
    ])
  })
})

describe("SampleStore (archivo)", () => {
  let dir: string | undefined
  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true })
  })

  test("persiste en DATA_DIR/samples.json de forma atómica y recarga", async () => {
    dir = await mkdtemp(join(tmpdir(), "senas-api-"))
    const layer = () => SampleStore.Live.pipe(Layer.provide(AppConfig.test({ dataDir: dir! })))
    await withStore(
      Effect.flatMap(SampleStore, (s) => s.add(seq("HOLA"), [])),
      layer(),
    )
    const files = await readdir(dir)
    expect(files).toEqual(["samples.json"]) // sin temporales residuales
    const saved = JSON.parse(await readFile(join(dir, "samples.json"), "utf8"))
    expect(saved.sequences[0].label).toBe("HOLA")
    const exit = await withStore(
      Effect.flatMap(SampleStore, (s) => s.summaries),
      layer(),
    )
    expect(Exit.isSuccess(exit) && exit.value).toEqual([{ label: "HOLA", kind: "word", count: 1 }])
  })

  test("archivo corrupto → StorageError al construir la capa", async () => {
    dir = await mkdtemp(join(tmpdir(), "senas-api-"))
    await Bun.write(join(dir, "samples.json"), "{no es json")
    const exit = await withStore(SampleStore, SampleStore.Live.pipe(Layer.provide(AppConfig.test({ dataDir: dir }))))
    expect(Exit.isFailure(exit) && JSON.stringify(exit.cause)).toContain("StorageError")
  })
})
