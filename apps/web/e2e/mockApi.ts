import type { Page, Route } from "@playwright/test"
import { ALPHABET, type HealthResponse, LEXICON, type LexiconEntry, type SampleSummary } from "@senas/shared"
import { translateLocally } from "../src/features/conversation/utils/localTranslate"

export const HEALTH: HealthResponse = {
  status: "ok",
  uptimeMs: 754_000,
  models: [
    { id: "senas-knn-v1", task: "sign-recognition", source: "plantillas LSP + muestras de usuario", state: "ready", license: "MIT" },
    { id: "onnx-community/whisper-base", task: "speech-to-text", source: "transformers.js (ONNX)", state: "ready", license: "Apache-2.0" },
    { id: "Xenova/mms-tts-spa", task: "text-to-speech", source: "transformers.js (ONNX)", state: "ready", license: "CC-BY-NC-4.0" },
  ],
}

const LEXICON_ENTRIES: LexiconEntry[] = LEXICON.map((s) => ({
  gloss: s.gloss,
  words: s.words,
  category: s.category,
  description: s.description,
  location: s.dominant.location,
  motion: s.dominant.motion,
  twoHanded: !!s.weak,
}))

/** WAV PCM mono de 0.1 s en silencio. */
const silentWav = (): Buffer => {
  const sampleRate = 8000
  const samples = 800
  const buf = Buffer.alloc(44 + samples * 2)
  buf.write("RIFF", 0)
  buf.writeUInt32LE(36 + samples * 2, 4)
  buf.write("WAVE", 8)
  buf.write("fmt ", 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write("data", 36)
  buf.writeUInt32LE(samples * 2, 40)
  return buf
}

export interface MockOptions {
  readonly health?: HealthResponse
  /** Simula backend apagado. */
  readonly offline?: boolean
}

/** Intercepta todas las llamadas a /api/** con respuestas deterministas. */
export const mockApi = async (page: Page, options: MockOptions = {}) => {
  let samples: SampleSummary[] = [
    { label: "A", kind: "letter", count: 3 },
    { label: "HOLA", kind: "word", count: 2 },
  ]
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) })

  await page.route("**/api/**", async (route) => {
    if (options.offline) return route.abort("connectionrefused")
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.replace(/^\/api/, "")
    const method = req.method()

    if (path === "/health") return json(route, options.health ?? HEALTH)
    if (path === "/signs/lexicon") return json(route, LEXICON_ENTRIES)
    if (path === "/signs/alphabet")
      return json(
        route,
        ALPHABET.map((l) => ({ letter: l.letter, motion: l.motion })),
      )
    if (path === "/signs/samples" && method === "GET") return json(route, samples)
    if (path === "/signs/samples" && method === "POST") {
      const body = req.postDataJSON() as { label: string; kind: "letter" | "word" }
      samples = [...samples.filter((s) => s.label !== body.label), { label: body.label, kind: body.kind, count: 1 }]
      return json(route, { ok: true })
    }
    if (path.startsWith("/signs/samples/") && method === "DELETE") {
      const label = decodeURIComponent(path.split("/").pop() ?? "")
      samples = samples.filter((s) => s.label !== label)
      return route.fulfill({ status: 204 })
    }
    if (path === "/translate/text-to-signs") {
      const { text } = req.postDataJSON() as { text: string }
      return json(route, { text, normalized: text.toLowerCase(), tokens: translateLocally(text) })
    }
    if (path === "/translate/signs-to-text") {
      const { tokens } = req.postDataJSON() as { tokens: { label: string }[] }
      return json(route, { text: tokens.map((t) => t.label.toLowerCase()).join(" ") })
    }
    if (path === "/speech/transcribe")
      return json(route, { text: "Hola, gracias", language: "es", durationMs: 1200, model: "whisper-base" })
    if (path === "/speech/synthesize") return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav() })
    if (path === "/speech/warmup") return json(route, { status: "accepted", models: (options.health ?? HEALTH).models }, 202)
    return json(route, { error: "not_found", message: `Ruta simulada no encontrada: ${path}` }, 404)
  })
}
