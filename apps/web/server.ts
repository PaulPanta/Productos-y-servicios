/**
 * Servidor de producción (Railway): sirve el build de Vite (`dist/`) y reenvía `/api/*`
 * a la API por la red privada de Railway, así la API no necesita dominio público ni CORS.
 * La app usa HashRouter, por lo que cualquier ruta desconocida cae en `index.html`.
 */
import { join, normalize } from "node:path"

const root = join(import.meta.dir, "dist")
const indexHtml = Bun.file(join(root, "index.html"))
const port = Number(Bun.env.PORT ?? 3000)
const apiUrl = Bun.env.API_INTERNAL_URL ?? "http://localhost:3001"

// La primera petición de voz puede cargar un modelo (varios segundos); Bun limita idleTimeout a 255 s.
const IDLE_TIMEOUT_SECONDS = 255
const MAX_REQUEST_BODY_BYTES = 12 * 1024 * 1024
const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "host"]

const forwardToApi = async (request: Request): Promise<Response> => {
  const url = new URL(request.url)
  const headers = new Headers(request.headers)
  for (const name of HOP_BY_HOP) headers.delete(name)
  try {
    return await fetch(`${apiUrl}${url.pathname}${url.search}`, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
      signal: request.signal,
    })
  } catch {
    return Response.json({ error: "api_unreachable", message: "No se pudo conectar con el servidor." }, { status: 502 })
  }
}

const staticFile = async (pathname: string): Promise<Response | undefined> => {
  if (pathname === "/") return undefined
  const path = normalize(join(root, decodeURIComponent(pathname)))
  if (!path.startsWith(root)) return undefined
  const file = Bun.file(path)
  if (!(await file.exists())) return undefined
  const immutable = pathname.startsWith("/assets/")
  return new Response(file, { headers: immutable ? { "Cache-Control": "public, max-age=31536000, immutable" } : {} })
}

Bun.serve({
  port,
  idleTimeout: IDLE_TIMEOUT_SECONDS,
  maxRequestBodySize: MAX_REQUEST_BODY_BYTES,
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === "/healthz") return new Response("ok")
    if (pathname === "/api" || pathname.startsWith("/api/")) return forwardToApi(request)
    return (await staticFile(pathname)) ?? new Response(indexHtml, { headers: { "Cache-Control": "no-cache" } })
  },
})

console.log(`web escuchando en http://localhost:${port}`)
