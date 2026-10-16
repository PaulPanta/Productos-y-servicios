import { Config, Context, Effect, Layer } from "effect"

export type ModelDtype = "auto" | "fp32" | "fp16" | "q8" | "int8" | "uint8" | "q4" | "bnb4" | "q4f16"

export interface AppConfigShape {
  readonly port: number
  readonly dataDir: string
  readonly modelsCache: string
  readonly sttModel: string
  readonly sttDtype: ModelDtype
  readonly ttsModel: string
  readonly ttsDtype: ModelDtype
  readonly corsOrigin: string
  /** Ruta del binario ffmpeg usado para decodificar audio. */
  readonly ffmpegPath: string
}

export const DEFAULT_CONFIG: AppConfigShape = {
  port: 3001,
  dataDir: "./data",
  modelsCache: "./.cache/models",
  sttModel: "onnx-community/whisper-base",
  sttDtype: "q8",
  ttsModel: "Xenova/mms-tts-spa",
  ttsDtype: "fp32",
  corsOrigin: "http://localhost:5173",
  ffmpegPath: "ffmpeg",
}

const DTYPES = ["auto", "fp32", "fp16", "q8", "int8", "uint8", "q4", "bnb4", "q4f16"] as const

/** Configuración tipada leída de variables de entorno mediante `effect/Config`. */
export const appConfig = Config.all({
  port: Config.port("PORT").pipe(Config.withDefault(DEFAULT_CONFIG.port)),
  dataDir: Config.string("DATA_DIR").pipe(Config.withDefault(DEFAULT_CONFIG.dataDir)),
  modelsCache: Config.string("MODELS_CACHE").pipe(Config.withDefault(DEFAULT_CONFIG.modelsCache)),
  sttModel: Config.string("STT_MODEL").pipe(Config.withDefault(DEFAULT_CONFIG.sttModel)),
  sttDtype: Config.literal(...DTYPES)("STT_DTYPE").pipe(Config.withDefault(DEFAULT_CONFIG.sttDtype)),
  ttsModel: Config.string("TTS_MODEL").pipe(Config.withDefault(DEFAULT_CONFIG.ttsModel)),
  ttsDtype: Config.literal(...DTYPES)("TTS_DTYPE").pipe(Config.withDefault(DEFAULT_CONFIG.ttsDtype)),
  corsOrigin: Config.string("CORS_ORIGIN").pipe(Config.withDefault(DEFAULT_CONFIG.corsOrigin)),
  ffmpegPath: Config.string("FFMPEG_PATH").pipe(Config.withDefault(DEFAULT_CONFIG.ffmpegPath)),
})

export class AppConfig extends Context.Tag("@senas/api/AppConfig")<AppConfig, AppConfigShape>() {
  /** Lee la configuración del entorno (falla al arrancar si un valor es inválido). */
  static readonly Live = Layer.effect(
    AppConfig,
    Effect.gen(function* () {
      return yield* appConfig
    }),
  )

  /** Configuración fija para pruebas. */
  static readonly test = (overrides: Partial<AppConfigShape> = {}) => Layer.succeed(AppConfig, { ...DEFAULT_CONFIG, ...overrides })
}
