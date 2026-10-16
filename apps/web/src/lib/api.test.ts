import { describe, expect, it } from "vitest"
import { mockFetch } from "../test/mockFetch"
import { ApiRequestError, api, errorMessage } from "./api"

describe("api client", () => {
  it("GET /health devuelve el contrato tipado", async () => {
    const fetchMock = mockFetch({ "GET /health": { json: { status: "ok", uptimeMs: 10, models: [] } } })
    const res = await api.health()
    expect(res.status).toBe("ok")
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.objectContaining({ method: "GET" }))
  })

  it("convierte respuestas ApiError en ApiRequestError con código y mensaje", async () => {
    mockFetch({ "POST /signs/recognize": { status: 422, json: { error: "unrecognizable_input", message: "No hay manos" } } })
    const err = await api.recognize({ frames: [] }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiRequestError)
    expect((err as ApiRequestError).status).toBe(422)
    expect((err as ApiRequestError).code).toBe("unrecognizable_input")
    expect(errorMessage(err)).toBe("No hay manos")
  })

  it("usa un mensaje genérico cuando el cuerpo de error no es JSON", async () => {
    mockFetch({ "GET /signs/samples": { status: 500, body: "boom" } })
    const err = (await api.samples().catch((e: unknown) => e)) as ApiRequestError
    expect(err.code).toBe("http_500")
    expect(err.message).toContain("500")
  })

  it("marca los fallos de red como isNetwork", async () => {
    mockFetch({ "GET /health": new TypeError("Failed to fetch") })
    const err = (await api.health().catch((e: unknown) => e)) as ApiRequestError
    expect(err.isNetwork).toBe(true)
    expect(err.message).toMatch(/servidor/)
  })

  it("acepta léxico como arreglo o envuelto", async () => {
    const entry = {
      gloss: "HOLA",
      words: ["hola"],
      category: "saludo",
      description: "",
      location: "forehead",
      motion: "side",
      twoHanded: false,
    }
    mockFetch({ "GET /signs/lexicon": { json: { entries: [entry] } }, "GET /signs/alphabet": { json: [{ letter: "A", motion: "none" }] } })
    expect(await api.lexicon()).toHaveLength(1)
    expect((await api.alphabet())[0]?.letter).toBe("A")
  })

  it("envía JSON en POST y lee la respuesta", async () => {
    const fetchMock = mockFetch({
      "POST /translate/text-to-signs": ({ body }) => ({
        json: { text: (body as { text: string }).text, normalized: "hola", tokens: [{ type: "sign", word: "hola", gloss: "HOLA" }] },
      }),
    })
    const res = await api.textToSigns("Hola")
    expect(res.tokens[0]).toEqual({ type: "sign", word: "hola", gloss: "HOLA" })
    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.headers).toMatchObject({ "Content-Type": "application/json" })
    expect(JSON.parse(String(init?.body))).toEqual({ text: "Hola" })
  })

  it("transcribe envía multipart con el campo audio", async () => {
    const fetchMock = mockFetch({ "POST /speech/transcribe": { json: { text: "hola", language: "es", durationMs: 1, model: "w" } } })
    await api.transcribe(new Blob(["x"], { type: "audio/webm" }))
    const body = fetchMock.mock.calls[0]?.[1]?.body
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get("audio")).toBeInstanceOf(Blob)
  })

  it("synthesize devuelve un Blob de audio", async () => {
    mockFetch({ "POST /speech/synthesize": { body: new Uint8Array([82, 73, 70, 70]), headers: { "Content-Type": "audio/wav" } } })
    const blob = await api.synthesize("hola")
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.size).toBe(4)
  })

  it("deleteSample codifica la etiqueta y tolera 204", async () => {
    const fetchMock = mockFetch({ "DELETE /signs/samples/BA%C3%91O": { status: 204 } })
    await expect(api.deleteSample("BAÑO")).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/signs/samples/BA%C3%91O")
  })

  it("warmup tolera 202 con o sin cuerpo", async () => {
    mockFetch({ "POST /speech/warmup": { status: 202 } })
    await expect(api.warmup()).resolves.toBeUndefined()
  })
})
