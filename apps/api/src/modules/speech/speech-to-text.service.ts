import type { TranscribeResponse } from "@senas/shared"
import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../../shared/config"
import { InternalError, type ModelUnavailableError, UnrecognizableInputError, ValidationError } from "../../shared/errors"
import { AudioDecoder, STT_SAMPLE_RATE } from "./audio-decoder.service"
import { makeLazyModel } from "./model-loader"
import { configureTransformers, loadAsr } from "./transformers"
import { durationMs } from "./wav"

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024
export const MAX_AUDIO_SECONDS = 300
const MIN_AUDIO_SECONDS = 0.2
/** Por debajo de esta energía RMS el audio se considera silencio (Whisper "alucina" con silencio). */
const SILENCE_RMS = 0.0015

export type TranscribeError = ValidationError | UnrecognizableInputError | ModelUnavailableError | InternalError

export interface SpeechToTextShape {
  readonly model: string
  readonly transcribe: (audio: Uint8Array) => Effect.Effect<TranscribeResponse, TranscribeError>
  readonly warmup: Effect.Effect<void>
}

export const rms = (pcm: Float32Array): number => {
  let sum = 0
  for (const sample of pcm) sum += sample * sample
  return pcm.length ? Math.sqrt(sum / pcm.length) : 0
}

/** Validaciones comunes sobre el audio decodificado. */
export const checkPcm = (pcm: Float32Array) =>
  Effect.gen(function* () {
    const seconds = pcm.length / STT_SAMPLE_RATE
    if (seconds < MIN_AUDIO_SECONDS) return yield* new UnrecognizableInputError({ message: "El audio es demasiado corto." })
    if (seconds > MAX_AUDIO_SECONDS) {
      return yield* new ValidationError({ message: `El audio no puede durar más de ${MAX_AUDIO_SECONDS / 60} minutos.` })
    }
    if (rms(pcm) < SILENCE_RMS) return yield* new UnrecognizableInputError({ message: "El audio está en silencio: no se detectó voz." })
  })

export const checkAudioBytes = (audio: Uint8Array) =>
  audio.byteLength === 0
    ? Effect.fail(new ValidationError({ message: "El archivo de audio está vacío." }))
    : audio.byteLength > MAX_AUDIO_BYTES
      ? Effect.fail(new ValidationError({ message: "El audio supera el tamaño máximo de 10 MB." }))
      : Effect.void

/** Voz → texto con Whisper (transformers.js + ONNX Runtime en CPU). */
export class SpeechToText extends Context.Tag("@senas/api/SpeechToText")<SpeechToText, SpeechToTextShape>() {
  static readonly Live = Layer.effect(
    SpeechToText,
    Effect.gen(function* () {
      const config = yield* AppConfig
      const decoder = yield* AudioDecoder
      configureTransformers(config.modelsCache)
      const asr = yield* makeLazyModel({
        status: {
          id: config.sttModel,
          task: "speech-to-text",
          source: `Whisper (OpenAI) · transformers.js/ONNX Runtime · ${config.sttDtype}`,
          license: "MIT",
        },
        load: () => loadAsr(config.sttModel, config.sttDtype),
      })

      const service: SpeechToTextShape = {
        model: config.sttModel,
        warmup: asr.warmup,
        transcribe: (audio) =>
          Effect.gen(function* () {
            yield* checkAudioBytes(audio)
            const pcm = yield* decoder.decode(audio)
            yield* checkPcm(pcm)
            const output = yield* asr.withModel((pipe) =>
              Effect.tryPromise({
                try: () => pipe(pcm, { language: "spanish", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 }),
                catch: (cause) => new InternalError({ message: "Falló la transcripción.", cause }),
              }),
            )
            const text = (Array.isArray(output) ? output.map((o) => o.text).join(" ") : output.text).replace(/\s+/g, " ").trim()
            if (!text) return yield* new UnrecognizableInputError({ message: "No se reconoció voz en el audio." })
            return { text, language: "es" as const, durationMs: durationMs(pcm.length, STT_SAMPLE_RATE), model: config.sttModel }
          }),
      }
      return service
    }),
  )
}
