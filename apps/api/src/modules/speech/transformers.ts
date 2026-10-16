import { env, pipeline } from "@huggingface/transformers"
import type { ModelDtype } from "../../shared/config"

/** Interfaces mínimas de los pipelines de transformers.js que usa la API. */
export type AsrPipeline = (audio: Float32Array, options: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>
export type TtsPipeline = (text: string) => Promise<{ audio: Float32Array; sampling_rate: number }>

/** Configura la caché local de modelos (idempotente). */
export const configureTransformers = (cacheDir: string) => {
  env.cacheDir = cacheDir
  env.allowLocalModels = false
}

export const loadAsr = async (model: string, dtype: ModelDtype): Promise<AsrPipeline> =>
  (await pipeline("automatic-speech-recognition", model, { dtype, device: "cpu" })) as unknown as AsrPipeline

export const loadTts = async (model: string, dtype: ModelDtype): Promise<TtsPipeline> =>
  (await pipeline("text-to-speech", model, { dtype, device: "cpu" })) as unknown as TtsPipeline
