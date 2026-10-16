import { describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { Effect, Exit, Layer } from "effect"
import { ModelRegistry } from "../src/modules/health"
import { AudioDecoder, checkPcm, durationMs, encodeWav, makeLazyModel, prepareTtsText, validateTtsText } from "../src/modules/speech"
import { AppConfig } from "../src/shared/config"

const tone = (seconds: number, amplitude = 0.5, rate = 16000) =>
  Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amplitude * Math.sin((2 * Math.PI * 440 * i) / rate))

describe("encodeWav", () => {
  test("cabecera RIFF/WAVE PCM16 mono correcta", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]), 16000)
    const view = new DataView(wav.buffer)
    const ascii = (o: number, n: number) => String.fromCharCode(...wav.slice(o, o + n))
    expect(wav.byteLength).toBe(44 + 5 * 2)
    expect(ascii(0, 4)).toBe("RIFF")
    expect(view.getUint32(4, true)).toBe(36 + 10)
    expect(ascii(8, 4)).toBe("WAVE")
    expect(ascii(12, 4)).toBe("fmt ")
    expect(view.getUint32(16, true)).toBe(16)
    expect(view.getUint16(20, true)).toBe(1) // PCM
    expect(view.getUint16(22, true)).toBe(1) // mono
    expect(view.getUint32(24, true)).toBe(16000)
    expect(view.getUint32(28, true)).toBe(32000) // byte rate
    expect(view.getUint16(32, true)).toBe(2) // block align
    expect(view.getUint16(34, true)).toBe(16)
    expect(ascii(36, 4)).toBe("data")
    expect(view.getUint32(40, true)).toBe(10)
  })

  test("cuantiza y recorta las muestras", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1, 2, -3]), 22050)
    const view = new DataView(wav.buffer)
    const samples = Array.from({ length: 7 }, (_, i) => view.getInt16(44 + i * 2, true))
    expect(samples).toEqual([0, 16384, -16384, 32767, -32768, 32767, -32768])
    expect(view.getUint32(24, true)).toBe(22050)
  })

  test("buffer vacío", () => {
    expect(encodeWav(new Float32Array(0), 16000).byteLength).toBe(44)
  })

  test("duración", () => {
    expect(durationMs(16000, 16000)).toBe(1000)
    expect(durationMs(8000, 16000)).toBe(500)
  })
})

describe("validación de audio y texto", () => {
  test("rechaza silencio y audio demasiado corto", async () => {
    const silent = await Effect.runPromiseExit(checkPcm(new Float32Array(16000)))
    const short = await Effect.runPromiseExit(checkPcm(tone(0.05)))
    const ok = await Effect.runPromiseExit(checkPcm(tone(1)))
    expect(Exit.isFailure(silent) && JSON.stringify(silent.cause)).toContain("UnrecognizableInputError")
    expect(Exit.isFailure(short)).toBe(true)
    expect(Exit.isSuccess(ok)).toBe(true)
  })

  test("prepara el texto para TTS (números en palabras)", () => {
    expect(prepareTtsText("  Tengo   23 años ")).toBe("Tengo veintitrés años")
  })

  test("valida longitud y contenido del texto TTS", async () => {
    expect(Exit.isFailure(await Effect.runPromiseExit(validateTtsText("   ")))).toBe(true)
    expect(Exit.isFailure(await Effect.runPromiseExit(validateTtsText("a".repeat(501))))).toBe(true)
    expect(Exit.isFailure(await Effect.runPromiseExit(validateTtsText("¿?!")))).toBe(true)
    expect(await Effect.runPromise(validateTtsText("Hola"))).toBe("Hola")
  })
})

describe.skipIf(!existsSync("/usr/bin/ffmpeg"))("AudioDecoder (ffmpeg)", () => {
  const layer = AudioDecoder.Live.pipe(Layer.provide(AppConfig.test({ ffmpegPath: "/usr/bin/ffmpeg" })))
  const decode = (bytes: Uint8Array) =>
    Effect.runPromiseExit(
      Effect.provide(
        Effect.flatMap(AudioDecoder, (d) => d.decode(bytes)),
        layer,
      ),
    )

  test("decodifica un WAV de 44.1 kHz a float32 mono de 16 kHz", async () => {
    const exit = await decode(encodeWav(tone(1, 0.5, 44100), 44100))
    expect(Exit.isSuccess(exit)).toBe(true)
    if (Exit.isSuccess(exit)) {
      expect(Math.abs(exit.value.length - 16000)).toBeLessThan(200)
      const peak = exit.value.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
      expect(peak).toBeGreaterThan(0.4)
      expect(peak).toBeLessThan(0.6)
    }
  })

  test("bytes que no son audio → UnrecognizableInputError", async () => {
    const exit = await decode(new TextEncoder().encode("esto no es audio"))
    expect(Exit.isFailure(exit) && JSON.stringify(exit.cause)).toContain("UnrecognizableInputError")
  })
})

describe("makeLazyModel", () => {
  const status = { id: "fake/model", task: "speech-to-text" as const, source: "test" }

  test("carga una sola vez aunque haya peticiones concurrentes y actualiza el registro", async () => {
    let loads = 0
    const program = Effect.gen(function* () {
      const registry = yield* ModelRegistry
      const model = yield* makeLazyModel({
        status,
        load: async () => {
          loads++
          await Bun.sleep(20)
          return { name: "modelo" }
        },
      })
      const before = (yield* registry.get(status.id))?.state
      const results = yield* Effect.all([model.get, model.get, model.get], { concurrency: "unbounded" })
      const after = yield* registry.get(status.id)
      return { before, results, after }
    })
    const { before, results, after } = await Effect.runPromise(Effect.provide(program, ModelRegistry.Live))
    expect(loads).toBe(1)
    expect(before).toBe("idle")
    expect(results.every((r) => r.name === "modelo")).toBe(true)
    expect(after?.state).toBe("ready")
  })

  test("un fallo deja el estado en error, devuelve ModelUnavailableError y permite reintentar", async () => {
    let attempt = 0
    const program = Effect.gen(function* () {
      const registry = yield* ModelRegistry
      const model = yield* makeLazyModel({
        status,
        load: async () => {
          attempt++
          if (attempt === 1) throw new Error("sin red")
          return 42
        },
      })
      const first = yield* Effect.either(model.get)
      const afterError = yield* registry.get(status.id)
      const second = yield* model.get
      return { first, afterError, second }
    })
    const { first, afterError, second } = await Effect.runPromise(Effect.provide(program, ModelRegistry.Live))
    expect(first._tag).toBe("Left")
    if (first._tag === "Left") expect(first.left._tag).toBe("ModelUnavailableError")
    expect(afterError?.state).toBe("error")
    expect(afterError?.detail).toContain("sin red")
    expect(second).toBe(42)
  })

  test("warmup carga en segundo plano", async () => {
    const program = Effect.gen(function* () {
      const registry = yield* ModelRegistry
      const model = yield* makeLazyModel({ status, load: async () => "ok" })
      yield* model.warmup
      yield* Effect.sleep("50 millis")
      return (yield* registry.get(status.id))?.state
    })
    expect(await Effect.runPromise(Effect.provide(program, ModelRegistry.Live))).toBe("ready")
  })
})
