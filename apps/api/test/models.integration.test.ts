/**
 * Prueba de integración con los modelos REALES (descarga ~200 MB la primera vez).
 * Se omite salvo que RUN_MODEL_TESTS=1:
 *   RUN_MODEL_TESTS=1 bun test test/models.integration.test.ts --timeout 600000
 */
import { afterAll, describe, expect, test } from "bun:test"
import type { HealthResponse, TranscribeResponse } from "@senas/shared"
import { lexiconKey } from "@senas/shared"
import { ManagedRuntime } from "effect"
import { createApp } from "../src/app"
import { makeAppLayer } from "../src/layers"
import { SampleStore } from "../src/modules/signs"
import { AppConfig } from "../src/shared/config"

const enabled = process.env.RUN_MODEL_TESTS === "1"

const words = (s: string) =>
  lexiconKey(s)
    .split(/[^a-zñ]+/)
    .filter(Boolean)
const overlap = (expected: string, actual: string) => {
  const got = new Set(words(actual))
  const exp = words(expected)
  return exp.filter((w) => got.has(w)).length / exp.length
}

describe.skipIf(!enabled)("modelos reales (transformers.js en Bun)", () => {
  const runtime = ManagedRuntime.make(
    makeAppLayer({
      config: AppConfig.test({
        modelsCache: process.env.MODELS_CACHE ?? "./.cache/models",
        sttModel: process.env.STT_MODEL ?? "onnx-community/whisper-base",
        ttsModel: process.env.TTS_MODEL ?? "Xenova/mms-tts-spa",
        ...(process.env.TTS_DTYPE ? { ttsDtype: process.env.TTS_DTYPE as "q8" } : {}),
        ...(process.env.STT_DTYPE ? { sttDtype: process.env.STT_DTYPE as "q8" } : {}),
        ffmpegPath: process.env.FFMPEG_PATH ?? "ffmpeg",
      }),
      sampleStore: SampleStore.InMemory(),
    }),
  )
  const app = createApp(runtime)
  const call = (path: string, init?: RequestInit) => app.handle(new Request(`http://localhost/api${path}`, init))
  afterAll(() => runtime.dispose())

  const synthesize = async (text: string) => {
    const t0 = performance.now()
    const res = await call("/speech/synthesize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    })
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("audio/wav")
    const wav = new Uint8Array(await res.arrayBuffer())
    console.log(`[modelos] TTS "${text}" → ${wav.byteLength} bytes WAV en ${Math.round(performance.now() - t0)} ms`)
    return wav
  }

  const transcribe = async (wav: Uint8Array) => {
    const form = new FormData()
    form.append("audio", new Blob([wav as Uint8Array<ArrayBuffer>], { type: "audio/wav" }), "voz.wav")
    const t0 = performance.now()
    const res = await call("/speech/transcribe", { method: "POST", body: form })
    expect(res.status).toBe(200)
    const body = (await res.json()) as TranscribeResponse
    console.log(`[modelos] STT → "${body.text}" (${body.durationMs} ms de audio) en ${Math.round(performance.now() - t0)} ms`)
    return body
  }

  test("TTS → WAV → STT: 'Hola, ¿cómo estás?'", async () => {
    const wav = await synthesize("Hola, ¿cómo estás?")
    const body = await transcribe(wav)
    expect(body.language).toBe("es")
    expect(words(body.text)).toContain("hola")
  })

  test("frase más larga: al menos la mitad de las palabras coinciden", async () => {
    const text = "Me llamo Ronaldo y quiero un vaso de agua"
    const body = await transcribe(await synthesize(text))
    expect(overlap(text, body.text)).toBeGreaterThanOrEqual(0.5)
  })

  test("health informa ambos modelos en estado ready", async () => {
    const body = (await (await call("/health")).json()) as HealthResponse
    console.log("[modelos]", JSON.stringify(body.models, null, 2))
    expect(body.models.every((m) => m.state === "ready")).toBe(true)
  })
})
