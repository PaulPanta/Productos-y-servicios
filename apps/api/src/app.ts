import { cors } from "@elysiajs/cors"
import type { ApiError } from "@senas/shared"
import type { ManagedRuntime } from "effect"
import { Elysia } from "elysia"
import type { AppServices } from "./layers"
import { healthRoutes } from "./modules/health"
import { signsRoutes } from "./modules/signs"
import { speechRoutes } from "./modules/speech"
import { translationRoutes } from "./modules/translation"
import { DEFAULT_CONFIG } from "./shared/config"
import { INTERNAL_ERROR_BODY } from "./shared/errors"
import { makeRunner } from "./shared/http"

export type AppRuntime = ManagedRuntime.ManagedRuntime<AppServices, unknown>

export interface CreateAppOptions {
  /** Orígenes permitidos para CORS (separados por coma). */
  readonly corsOrigin?: string
}

const apiError = (error: string, message: string): ApiError => ({ error, message })

const describeValidation = (error: unknown): string => {
  const first = (error as { all?: readonly { path?: string; message?: string }[] }).all?.[0]
  const path = first?.path ? first.path.replace(/^\//, "").replace(/\//g, ".") : ""
  return path ? `Datos de entrada inválidos en "${path}".` : "Datos de entrada inválidos."
}

/**
 * Construye la app HTTP. Las rutas solo traducen HTTP ↔ efectos; toda la lógica corre en
 * el `ManagedRuntime` recibido (en pruebas: un runtime con capas de prueba).
 */
export const createApp = (runtime: AppRuntime, options: CreateAppOptions = {}) => {
  const run = makeRunner(runtime)
  const origins = (options.corsOrigin ?? DEFAULT_CONFIG.corsOrigin)
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
  return new Elysia()
    .use(
      cors({
        origin: origins.length === 1 ? origins[0] : origins,
        methods: ["GET", "POST", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Accept"],
      }),
    )
    .onError(({ code, error, set }) => {
      switch (code) {
        case "VALIDATION":
          set.status = 400
          return apiError("validation_error", describeValidation(error))
        case "INVALID_FILE_TYPE":
          set.status = 400
          return apiError("validation_error", "Tipo de archivo no admitido.")
        case "PARSE":
          set.status = 400
          return apiError("validation_error", "El cuerpo de la solicitud está mal formado.")
        case "NOT_FOUND":
          set.status = 404
          return apiError("not_found", "Ruta no encontrada.")
        default:
          console.error("[api] error no controlado", error)
          set.status = 500
          return INTERNAL_ERROR_BODY
      }
    })
    .group("/api", (api) => api.use(healthRoutes(run)).use(signsRoutes(run)).use(translationRoutes(run)).use(speechRoutes(run)))
}

export type App = ReturnType<typeof createApp>
