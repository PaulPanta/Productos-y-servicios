import { Layer } from "effect"
import type { ConfigError } from "effect/ConfigError"
import { HealthService, ModelRegistry } from "./modules/health"
import { SampleStore, SignsService } from "./modules/signs"
import { AudioDecoder, SpeechToText, TextToSpeech } from "./modules/speech"
import { TranslationService } from "./modules/translation"
import { AppConfig } from "./shared/config"
import type { StorageError } from "./shared/errors"

/** Servicios disponibles para los efectos que ejecutan las rutas. */
export type AppServices =
  | AppConfig
  | ModelRegistry
  | HealthService
  | SampleStore
  | SignsService
  | TranslationService
  | SpeechToText
  | TextToSpeech

export interface AppLayerOptions {
  readonly config?: Layer.Layer<AppConfig, ConfigError>
  readonly sampleStore?: Layer.Layer<SampleStore, StorageError, AppConfig>
  readonly speechToText?: Layer.Layer<SpeechToText, never, AppConfig | ModelRegistry>
  readonly textToSpeech?: Layer.Layer<TextToSpeech, never, AppConfig | ModelRegistry>
}

/**
 * Composición de la aplicación. Cada dependencia puede sustituirse (p. ej. en pruebas:
 * almacén en memoria y modelos de voz simulados).
 */
export const makeAppLayer = (options: AppLayerOptions = {}) => {
  const infra = Layer.mergeAll(options.config ?? AppConfig.Live, ModelRegistry.Live)
  const services = Layer.mergeAll(
    HealthService.Live,
    SignsService.Live.pipe(Layer.provideMerge(options.sampleStore ?? SampleStore.Live)),
    TranslationService.Live,
    options.speechToText ?? SpeechToText.Live.pipe(Layer.provide(AudioDecoder.Live)),
    options.textToSpeech ?? TextToSpeech.Live,
  )
  return services.pipe(Layer.provideMerge(infra))
}

export const AppLayer = makeAppLayer()
