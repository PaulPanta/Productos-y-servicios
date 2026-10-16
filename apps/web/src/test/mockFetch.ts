import { vi } from "vitest"

export type MockResponse = { status?: number; json?: unknown; body?: BodyInit | null; headers?: Record<string, string> } | Error

export type Handler = (req: { method: string; path: string; body: unknown; init?: RequestInit }) => MockResponse | Promise<MockResponse>

/** Instala un `fetch` simulado que enruta por "MÉTODO /ruta" (sin el prefijo /api). */
export const mockFetch = (routes: Record<string, Handler | MockResponse>) => {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input.toString(), "http://localhost")
    const path = url.pathname.replace(/^\/api/, "")
    const method = (init?.method ?? "GET").toUpperCase()
    const entry = routes[`${method} ${path}`]
    if (!entry) return new Response(JSON.stringify({ error: "not_found", message: `Sin mock: ${method} ${path}` }), { status: 404 })
    let body: unknown = init?.body
    if (typeof body === "string") {
      try {
        body = JSON.parse(body)
      } catch {
        // cuerpo no JSON
      }
    }
    const res = typeof entry === "function" ? await entry({ method, path, body, init }) : entry
    if (res instanceof Error) throw res
    const status = res.status ?? 200
    if (res.json !== undefined)
      return new Response(JSON.stringify(res.json), { status, headers: { "Content-Type": "application/json", ...res.headers } })
    return new Response(res.body ?? null, { status, headers: res.headers })
  })
  vi.stubGlobal("fetch", fn)
  return fn
}
