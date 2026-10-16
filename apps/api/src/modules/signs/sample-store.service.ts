import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { FeatureSample, SampleSummary, SequenceSample } from "@senas/shared"
import { Context, Effect, Layer, Ref } from "effect"
import { AppConfig } from "../../shared/config"
import { NotFoundError, StorageError } from "../../shared/errors"

/** Contenido persistido de las muestras de calibración. */
export interface SampleData {
  /** Secuencias completas (DTW) por etiqueta. */
  readonly sequences: readonly SequenceSample[]
  /** Frames individuales de letras usados como vecinos del k-NN. */
  readonly letters: readonly FeatureSample[]
}

export const EMPTY_SAMPLES: SampleData = { sequences: [], letters: [] }

export interface SampleStoreShape {
  readonly summaries: Effect.Effect<readonly SampleSummary[]>
  readonly sequences: Effect.Effect<readonly SequenceSample[]>
  readonly letterSamples: Effect.Effect<readonly FeatureSample[]>
  readonly add: (sequence: SequenceSample, letterFeatures: readonly FeatureSample[]) => Effect.Effect<SampleSummary, StorageError>
  readonly remove: (label: string) => Effect.Effect<void, NotFoundError | StorageError>
}

export const summarize = (data: SampleData): SampleSummary[] => {
  const counts = new Map<string, SampleSummary>()
  for (const s of data.sequences) {
    const key = `${s.kind}:${s.label}`
    const prev = counts.get(key)
    counts.set(key, { label: s.label, kind: s.kind, count: (prev?.count ?? 0) + 1 })
  }
  return [...counts.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label))
}

const isSampleData = (u: unknown): u is SampleData =>
  typeof u === "object" && u !== null && Array.isArray((u as SampleData).sequences) && Array.isArray((u as SampleData).letters)

/**
 * Construye el almacén sobre un estado en memoria y una función de persistencia.
 * Las escrituras se serializan con un semáforo para que el archivo nunca quede a medias.
 */
const makeStore = (initial: SampleData, persist: (data: SampleData) => Effect.Effect<void, StorageError>) =>
  Effect.gen(function* () {
    const ref = yield* Ref.make(initial)
    const lock = yield* Effect.makeSemaphore(1)
    const commit = (f: (d: SampleData) => SampleData) =>
      Effect.gen(function* () {
        const next = f(yield* Ref.get(ref))
        yield* persist(next)
        yield* Ref.set(ref, next)
        return next
      })

    const store: SampleStoreShape = {
      summaries: Effect.map(Ref.get(ref), summarize),
      sequences: Effect.map(Ref.get(ref), (d) => d.sequences),
      letterSamples: Effect.map(Ref.get(ref), (d) => d.letters),
      add: (sequence, letterFeatures) =>
        commit((d) => ({ sequences: [...d.sequences, sequence], letters: [...d.letters, ...letterFeatures] })).pipe(
          Effect.flatMap((d) => {
            const summary = summarize(d).find((s) => s.label === sequence.label && s.kind === sequence.kind)
            return summary ? Effect.succeed(summary) : Effect.dieMessage(`No se encontró el resumen de "${sequence.label}" tras guardarlo.`)
          }),
          lock.withPermits(1),
        ),
      remove: (label) =>
        Effect.gen(function* () {
          const current = yield* Ref.get(ref)
          if (!current.sequences.some((s) => s.label === label) && !current.letters.some((s) => s.label === label)) {
            return yield* new NotFoundError({ message: `No existen muestras con la etiqueta "${label}".` })
          }
          yield* commit((d) => ({
            sequences: d.sequences.filter((s) => s.label !== label),
            letters: d.letters.filter((s) => s.label !== label),
          }))
        }).pipe(lock.withPermits(1)),
    }
    return store
  })

/** Lee el archivo de muestras; si no existe devuelve un almacén vacío. */
export const loadSampleFile = (file: string) =>
  Effect.tryPromise({
    try: async () => {
      const text = await readFile(file, "utf8").catch((e: NodeJS.ErrnoException) => {
        if (e.code === "ENOENT") return null
        throw e
      })
      if (text === null) return EMPTY_SAMPLES
      const parsed: unknown = JSON.parse(text)
      if (!isSampleData(parsed)) throw new Error("Formato de samples.json inválido")
      return parsed
    },
    catch: (cause) => new StorageError({ message: `No se pudo leer ${file}.`, cause }),
  })

/** Escritura atómica: se escribe un temporal y se renombra sobre el destino. */
export const writeSampleFile = (file: string, data: SampleData) =>
  Effect.tryPromise({
    try: async () => {
      await mkdir(dirname(file), { recursive: true })
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
      await writeFile(tmp, JSON.stringify(data), "utf8")
      await rename(tmp, file)
    },
    catch: (cause) => new StorageError({ message: `No se pudo guardar ${file}.`, cause }),
  })

export class SampleStore extends Context.Tag("@senas/api/SampleStore")<SampleStore, SampleStoreShape>() {
  /** Persiste en `DATA_DIR/samples.json`. */
  static readonly Live = Layer.effect(
    SampleStore,
    Effect.gen(function* () {
      const { dataDir } = yield* AppConfig
      const file = join(dataDir, "samples.json")
      const initial = yield* loadSampleFile(file)
      return yield* makeStore(initial, (data) => writeSampleFile(file, data))
    }),
  )

  /** Solo memoria (pruebas). */
  static readonly InMemory = (initial: SampleData = EMPTY_SAMPLES) =>
    Layer.effect(
      SampleStore,
      makeStore(initial, () => Effect.void),
    )
}
