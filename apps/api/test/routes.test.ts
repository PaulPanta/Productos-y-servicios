import { afterAll, describe, expect, test } from "bun:test"
import type {
  ApiError,
  ClassifyHandResponse,
  HealthResponse,
  LexiconEntry,
  RecognizeSequenceResponse,
  SampleSummary,
  SignsToTextResponse,
  TextToSignsResponse,
  TranscribeResponse,
} from "@senas/shared"
import { encodeWav } from "../src/modules/speech"
import { handOf, MOCK_STT_MODEL, makeTestApp, sequenceOf, staticSequence } from "./helpers"

const { call, json, runtime } = makeTestApp()
afterAll(() => runtime.dispose())

const expectApiError = async (res: Response, status: number, code: string) => {
  expect(res.status).toBe(status)
  const body = (await res.json()) as ApiError
  expect(body.error).toBe(code)
  expect(typeof body.message).toBe("string")
  expect(body.message.length).toBeGreaterThan(0)
  return body
}

describe("GET /api/health", () => {
  test("estado y modelos", async () => {
    const res = await call("/health")
    expect(res.status).toBe(200)
    const body = (await res.json()) as HealthResponse
    expect(body.status).toBe("ok")
    expect(body.uptimeMs).toBeGreaterThanOrEqual(0)
    const sign = body.models.find((m) => m.task === "sign-recognition")
    expect(sign).toEqual(expect.objectContaining({ state: "ready", source: "Plantillas LSP paramétricas + k-NN (packages/shared)" }))
    expect(body.models.map((m) => m.task).sort()).toEqual(["sign-recognition", "speech-to-text", "text-to-speech"])
  })

  test("CORS para el frontend", async () => {
    const res = await call("/health", { headers: { origin: "http://localhost:5173" } })
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173")
  })

  test("ruta inexistente → 404", async () => {
    await expectApiError(await call("/no-existe"), 404, "not_found")
  })
})

describe("signs", () => {
  test("GET /signs/lexicon", async () => {
    const res = await call("/signs/lexicon")
    expect(res.status).toBe(200)
    const body = (await res.json()) as LexiconEntry[]
    expect(body.find((e) => e.gloss === "HOLA")).toEqual(expect.objectContaining({ words: ["hola", "buenas"], category: "saludo" }))
  })

  test("GET /signs/alphabet", async () => {
    const body = (await (await call("/signs/alphabet")).json()) as { letter: string; motion: string }[]
    expect(body[0]).toEqual({ letter: "A", motion: "none" })
    expect(body.find((l) => l.letter === "Z")?.motion).toBe("z")
  })

  test("POST /signs/classify", async () => {
    const res = await json("/signs/classify", { hand: handOf("V") })
    expect(res.status).toBe(200)
    const body = (await res.json()) as ClassifyHandResponse
    expect(body.label).toBe("V")
    expect(body.topK[0]?.label).toBe("V")
  })

  test("POST /signs/classify con 20 landmarks → 400", async () => {
    const hand = handOf("V")
    await expectApiError(await json("/signs/classify", { hand: { ...hand, landmarks: hand.landmarks.slice(1) } }), 400, "validation_error")
  })

  test("POST /signs/classify con cuerpo inválido → 400", async () => {
    await expectApiError(await json("/signs/classify", { hand: { handedness: "Middle", landmarks: [] } }), 400, "validation_error")
    await expectApiError(await json("/signs/classify", {}), 400, "validation_error")
  })

  test("JSON mal formado → 400", async () => {
    const res = await call("/signs/classify", { method: "POST", headers: { "content-type": "application/json" }, body: "{malo" })
    expect(res.status).toBe(400)
  })

  test("POST /signs/recognize", async () => {
    const res = await json("/signs/recognize", { frames: sequenceOf("FLAT", (i) => ({ x: 0.4 + i * 0.012, y: 0.2 })) })
    expect(res.status).toBe(200)
    const body = (await res.json()) as RecognizeSequenceResponse
    expect(body.best?.label).toBe("HOLA")
    expect(body.analysis.frames).toBe(20)
    expect(body.candidates.length).toBeGreaterThan(0)
  })

  test("POST /signs/recognize sin frames o sin manos → 422", async () => {
    await expectApiError(await json("/signs/recognize", { frames: [] }), 422, "unrecognizable_input")
    await expectApiError(
      await json("/signs/recognize", {
        frames: [
          { t: 0, hands: [] },
          { t: 40, hands: [] },
        ],
      }),
      422,
      "unrecognizable_input",
    )
  })

  test("muestras: crear, listar, borrar y 404", async () => {
    const created = await json("/signs/samples", { label: "casa2", kind: "word", frames: staticSequence("FLAT", 4) })
    expect(created.status).toBe(201)
    expect(await created.json()).toEqual({ label: "CASA2", kind: "word", count: 1 })

    const letter = await json("/signs/samples", { label: "A", kind: "letter", frames: staticSequence("A", 3) })
    expect(letter.status).toBe(201)

    const listed = (await (await call("/signs/samples")).json()) as SampleSummary[]
    expect(listed).toEqual([
      { label: "A", kind: "letter", count: 1 },
      { label: "CASA2", kind: "word", count: 1 },
    ])

    const del = await call("/signs/samples/casa2", { method: "DELETE" })
    expect(del.status).toBe(204)
    await expectApiError(await call("/signs/samples/casa2", { method: "DELETE" }), 404, "not_found")
    const encoded = await call(`/signs/samples/${encodeURIComponent("MI SEÑA")}`, { method: "DELETE" })
    await expectApiError(encoded, 404, "not_found")
  })

  test("muestras inválidas → 400 / 422", async () => {
    await expectApiError(
      await json("/signs/samples", { label: "X", kind: "frase", frames: staticSequence("A", 1) }),
      400,
      "validation_error",
    )
    await expectApiError(await json("/signs/samples", { label: "X", kind: "word", frames: [] }), 400, "validation_error")
    await expectApiError(
      await json("/signs/samples", { label: "X", kind: "word", frames: [{ t: 0, hands: [] }] }),
      422,
      "unrecognizable_input",
    )
  })
})

describe("translation", () => {
  test("POST /translate/text-to-signs", async () => {
    const res = await json("/translate/text-to-signs", { text: "Hola, ¿cómo estás? Me llamo Ronaldo" })
    expect(res.status).toBe(200)
    const body = (await res.json()) as TextToSignsResponse
    expect(body.tokens.map((t) => (t.type === "sign" ? t.gloss : t.letters.join("")))).toEqual(["HOLA", "COMO", "YO", "NOMBRE", "RONALDO"])
  })

  test("POST /translate/text-to-signs sin texto → 400", async () => {
    await expectApiError(await json("/translate/text-to-signs", {}), 400, "validation_error")
    await expectApiError(await json("/translate/text-to-signs", { text: 5 }), 400, "validation_error")
    await expectApiError(await json("/translate/text-to-signs", { text: "a".repeat(2001) }), 400, "validation_error")
  })

  test("POST /translate/signs-to-text", async () => {
    const res = await json("/translate/signs-to-text", {
      tokens: [
        { kind: "word", label: "DONDE" },
        { kind: "word", label: "BAÑO" },
      ],
    })
    expect(res.status).toBe(200)
    expect(((await res.json()) as SignsToTextResponse).text).toBe("¿Dónde baño?")
  })

  test("POST /translate/signs-to-text inválido → 400", async () => {
    await expectApiError(await json("/translate/signs-to-text", { tokens: [{ kind: "x", label: "A" }] }), 400, "validation_error")
  })
})

describe("speech (modelos simulados)", () => {
  const upload = (blob: Blob, field = "audio") => {
    const form = new FormData()
    form.append(field, blob, "voz.wav")
    return call("/speech/transcribe", { method: "POST", body: form })
  }

  test("POST /speech/transcribe", async () => {
    const res = await upload(new Blob([encodeWav(new Float32Array(1600).fill(0.1), 16000)], { type: "audio/wav" }))
    expect(res.status).toBe(200)
    const body = (await res.json()) as TranscribeResponse
    expect(body).toEqual({ text: "hola como estas", language: "es", durationMs: 1000, model: MOCK_STT_MODEL })
  })

  test("POST /speech/transcribe sin archivo → 400", async () => {
    await expectApiError(await call("/speech/transcribe", { method: "POST", body: new FormData() }), 400, "validation_error")
  })

  test("POST /speech/transcribe con archivo vacío → 400", async () => {
    await expectApiError(await upload(new Blob([], { type: "audio/wav" })), 400, "validation_error")
  })

  test("POST /speech/transcribe > 10 MB → 400", async () => {
    const res = await upload(new Blob([new Uint8Array(10 * 1024 * 1024 + 10)], { type: "audio/webm" }))
    expect(res.status).toBe(400)
  })

  test("POST /speech/synthesize → audio/wav", async () => {
    const res = await json("/speech/synthesize", { text: "Hola, ¿cómo estás?" })
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("audio/wav")
    const bytes = new Uint8Array(await res.arrayBuffer())
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("RIFF")
  })

  test("POST /speech/synthesize con texto vacío o largo → 400", async () => {
    await expectApiError(await json("/speech/synthesize", { text: "  " }), 400, "validation_error")
    await expectApiError(await json("/speech/synthesize", { text: "a".repeat(501) }), 400, "validation_error")
    await expectApiError(await json("/speech/synthesize", {}), 400, "validation_error")
  })

  test("POST /speech/warmup → 202", async () => {
    const res = await call("/speech/warmup", { method: "POST" })
    expect(res.status).toBe(202)
    const body = (await res.json()) as { status: string; models: { task: string }[] }
    expect(body.status).toBe("accepted")
    expect(body.models.map((m) => m.task).sort()).toEqual(["speech-to-text", "text-to-speech"])
  })
})

describe("speech con modelos no disponibles → 503", () => {
  const failing = makeTestApp({ stt: { fail: true }, tts: { fail: true } })
  afterAll(() => failing.runtime.dispose())

  test("transcribe", async () => {
    const form = new FormData()
    form.append("audio", new Blob([encodeWav(new Float32Array(1600).fill(0.1), 16000)], { type: "audio/wav" }), "a.wav")
    await expectApiError(await failing.call("/speech/transcribe", { method: "POST", body: form }), 503, "model_unavailable")
  })

  test("synthesize", async () => {
    await expectApiError(await failing.json("/speech/synthesize", { text: "hola" }), 503, "model_unavailable")
  })

  test("health refleja el error", async () => {
    const body = (await (await failing.call("/health")).json()) as HealthResponse
    expect(body.models.filter((m) => m.state === "error")).toHaveLength(2)
  })
})
