import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiRequestError, api } from "../../../lib/api"
import { universidadFrames } from "../utils/testFrames"
import { useRecognizeSegment } from "./useRecognition"

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
)

afterEach(() => vi.restoreAllMocks())

describe("useRecognizeSegment", () => {
  it("sin backend reconoce la palabra en el navegador (antes solo devolvía letras)", async () => {
    vi.spyOn(api, "recognize").mockRejectedValue(new ApiRequestError(0, "network_error", "sin conexión"))
    const { result } = renderHook(() => useRecognizeSegment(), { wrapper })
    const outcome = await result.current.mutateAsync(universidadFrames())
    expect(outcome.source).toBe("local")
    expect(outcome.best).toMatchObject({ kind: "word", label: "UNIVERSIDAD" })
  })

  it("también usa el respaldo local ante un error 5xx del servidor", async () => {
    vi.spyOn(api, "recognize").mockRejectedValue(new ApiRequestError(502, "http_502", "bad gateway"))
    const { result } = renderHook(() => useRecognizeSegment(), { wrapper })
    const outcome = await result.current.mutateAsync(universidadFrames())
    expect(outcome.source).toBe("local")
    expect(outcome.best?.kind).toBe("word")
  })

  it("con el servidor disponible usa su respuesta", async () => {
    vi.spyOn(api, "recognize").mockResolvedValue({
      analysis: {} as never,
      best: { kind: "word", label: "GRACIAS", score: 0.8 },
      candidates: [{ kind: "word", label: "GRACIAS", score: 0.8 }],
    })
    const { result } = renderHook(() => useRecognizeSegment(), { wrapper })
    const outcome = await result.current.mutateAsync(universidadFrames())
    expect(outcome.source).toBe("server")
    expect(outcome.best?.label).toBe("GRACIAS")
  })

  it("un error de validación (4xx) no se enmascara con el respaldo local", async () => {
    vi.spyOn(api, "recognize").mockRejectedValue(new ApiRequestError(400, "validation_error", "frames inválidos"))
    const { result } = renderHook(() => useRecognizeSegment(), { wrapper })
    await expect(result.current.mutateAsync(universidadFrames())).rejects.toThrow("frames inválidos")
  })
})
