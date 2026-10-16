import { ALL_SHAPES, type CaptureFrame, type HandObservation, LETTER_SHAPES, synthesizeHandImage } from "@senas/shared"
import { Effect, Layer, ManagedRuntime } from "effect"
import { createApp } from "../src/app"
import { makeAppLayer } from "../src/layers"
import { ModelRegistry } from "../src/modules/health"
import { EMPTY_SAMPLES, type SampleData, SampleStore } from "../src/modules/signs"
import { checkAudioBytes, encodeWav, SpeechToText, TextToSpeech, validateTtsText } from "../src/modules/speech"
import { AppConfig } from "../src/shared/config"
import { ModelUnavailableError } from "../src/shared/errors"

export const MOCK_STT_MODEL = "mock/whisper"
export const MOCK_TTS_MODEL = "mock/mms-tts"

/** STT simulado: nunca descarga modelos. `fail` simula un modelo no disponible. */
export const MockSpeechToText = (options: { text?: string; fail?: boolean } = {}) =>
  Layer.effect(
    SpeechToText,
    Effect.gen(function* () {
      const registry = yield* ModelRegistry
      yield* registry.register({ id: MOCK_STT_MODEL, task: "speech-to-text", source: "mock", state: options.fail ? "error" : "ready" })
      return {
        model: MOCK_STT_MODEL,
        warmup: Effect.void,
        transcribe: (audio: Uint8Array) =>
          Effect.gen(function* () {
            yield* checkAudioBytes(audio)
            if (options.fail) return yield* new ModelUnavailableError({ model: MOCK_STT_MODEL, message: "Modelo de voz no disponible." })
            return { text: options.text ?? "hola como estas", language: "es" as const, durationMs: 1000, model: MOCK_STT_MODEL }
          }),
      }
    }),
  )

/** TTS simulado: devuelve 0.1 s de un tono a 16 kHz codificado como WAV. */
export const MockTextToSpeech = (options: { fail?: boolean } = {}) =>
  Layer.effect(
    TextToSpeech,
    Effect.gen(function* () {
      const registry = yield* ModelRegistry
      yield* registry.register({ id: MOCK_TTS_MODEL, task: "text-to-speech", source: "mock", state: options.fail ? "error" : "ready" })
      return {
        model: MOCK_TTS_MODEL,
        warmup: Effect.void,
        synthesize: (text: string) =>
          Effect.gen(function* () {
            yield* validateTtsText(text)
            if (options.fail) return yield* new ModelUnavailableError({ model: MOCK_TTS_MODEL, message: "Modelo de voz no disponible." })
            const pcm = Float32Array.from({ length: 1600 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / 16000))
            return encodeWav(pcm, 16000)
          }),
      }
    }),
  )

export interface TestRuntimeOptions {
  readonly samples?: SampleData
  readonly stt?: Parameters<typeof MockSpeechToText>[0]
  readonly tts?: Parameters<typeof MockTextToSpeech>[0]
}

export const makeTestLayer = (options: TestRuntimeOptions = {}) =>
  makeAppLayer({
    config: AppConfig.test({ dataDir: "/nonexistent" }),
    sampleStore: SampleStore.InMemory(options.samples ?? EMPTY_SAMPLES),
    speechToText: MockSpeechToText(options.stt),
    textToSpeech: MockTextToSpeech(options.tts),
  })

export const makeTestRuntime = (options: TestRuntimeOptions = {}) => ManagedRuntime.make(makeTestLayer(options))

export const makeTestApp = (options: TestRuntimeOptions = {}) => {
  const runtime = makeTestRuntime(options)
  const app = createApp(runtime)
  const call = (path: string, init: RequestInit = {}) => app.handle(new Request(`http://localhost/api${path}`, init))
  const json = (path: string, body: unknown, method = "POST") =>
    call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  return { app, runtime, call, json }
}

// --- Landmarks sintéticos ---------------------------------------------------

export const handOf = (shapeId: string, placement: Partial<Parameters<typeof synthesizeHandImage>[1]> = {}): HandObservation => {
  const shape = LETTER_SHAPES[shapeId] ?? ALL_SHAPES[shapeId]
  if (!shape) throw new Error(`Forma desconocida ${shapeId}`)
  return {
    handedness: placement.mirror ? "Left" : "Right",
    landmarks: synthesizeHandImage(shape, { wrist: { x: 0.45, y: 0.6 }, size: 0.15, ...placement }),
  }
}

/** Secuencia de frames con una forma que sigue la trayectoria `path`. */
export const sequenceOf = (shapeId: string, path: (i: number) => { x: number; y: number }, frames = 20): CaptureFrame[] =>
  Array.from({ length: frames }, (_, i) => ({ t: i * 40, hands: [handOf(shapeId, { wrist: path(i), size: 0.12 })] }))

export const staticSequence = (shapeId: string, frames = 12) => sequenceOf(shapeId, () => ({ x: 0.5, y: 0.7 }), frames)
