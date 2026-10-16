import { numberToSpanish } from "@senas/shared"
import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../../shared/config"
import { InternalError, type ModelUnavailableError, ValidationError } from "../../shared/errors"
import { makeLazyModel } from "./model-loader"
import { configureTransformers, loadTts } from "./transformers"
import { encodeWav } from "./wav"

export const MAX_TTS_CHARS = 500

export interface TextToSpeechShape {
  readonly model: string
  /** Devuelve un WAV PCM16 mono. */
  readonly synthesize: (text: string) => Effect.Effect<Uint8Array<ArrayBuffer>, ValidationError | ModelUnavailableError | InternalError>
  readonly warmup: Effect.Effect<void>
}

/**
 * Prepara el texto para MMS-TTS: espacios normalizados y números escritos en palabras
 * (el vocabulario del modelo solo contiene letras).
 */
export const prepareTtsText = (text: string): string =>
  text
    .replace(/\d+/g, (d) => numberToSpanish(Number(d)) ?? d)
    .replace(/\s+/g, " ")
    .trim()

export const validateTtsText = (text: string) =>
  Effect.gen(function* () {
    const clean = prepareTtsText(text)
    if (!clean) return yield* new ValidationError({ message: "El texto a sintetizar está vacío." })
    if (text.length > MAX_TTS_CHARS) {
      return yield* new ValidationError({ message: `El texto a sintetizar no puede superar ${MAX_TTS_CHARS} caracteres.` })
    }
    if (!/\p{L}/u.test(clean)) return yield* new ValidationError({ message: "El texto debe contener al menos una letra." })
    return clean
  })

/** Texto → voz con Meta MMS-TTS (VITS, español). */
export class TextToSpeech extends Context.Tag("@senas/api/TextToSpeech")<TextToSpeech, TextToSpeechShape>() {
  static readonly Live = Layer.effect(
    TextToSpeech,
    Effect.gen(function* () {
      const config = yield* AppConfig
      configureTransformers(config.modelsCache)
      const tts = yield* makeLazyModel({
        status: {
          id: config.ttsModel,
          task: "text-to-speech",
          source: `Meta MMS-TTS (VITS) · transformers.js/ONNX Runtime · ${config.ttsDtype}`,
          license: "CC-BY-NC-4.0 (uso no comercial)",
        },
        load: () => loadTts(config.ttsModel, config.ttsDtype),
      })
      const service: TextToSpeechShape = {
        model: config.ttsModel,
        warmup: tts.warmup,
        synthesize: (text) =>
          Effect.gen(function* () {
            const clean = yield* validateTtsText(text)
            const out = yield* tts.withModel((pipe) =>
              Effect.tryPromise({
                try: () => pipe(clean),
                catch: (cause) => new InternalError({ message: "Falló la síntesis de voz.", cause }),
              }),
            )
            return encodeWav(out.audio, out.sampling_rate)
          }),
      }
      return service
    }),
  )
}
