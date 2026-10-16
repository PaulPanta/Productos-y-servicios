import type { ApiError } from "@senas/shared"
import { Data } from "effect"

/** Entrada inválida (formato, tamaño, landmarks incompletos…). → 400 */
export class ValidationError extends Data.TaggedError("ValidationError")<{
  readonly message: string
}> {}

/** Recurso inexistente. → 404 */
export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  readonly message: string
}> {}

/** La entrada es válida pero no se puede interpretar (sin manos, audio vacío…). → 422 */
export class UnrecognizableInputError extends Data.TaggedError("UnrecognizableInputError")<{
  readonly message: string
}> {}

/** Un modelo de IA no está disponible (descarga o carga fallida). → 503 */
export class ModelUnavailableError extends Data.TaggedError("ModelUnavailableError")<{
  readonly model: string
  readonly message: string
  readonly cause?: unknown
}> {}

/** Error al leer/escribir el almacenamiento persistente. → 500 */
export class StorageError extends Data.TaggedError("StorageError")<{
  readonly message: string
  readonly cause?: unknown
}> {}

/** Error inesperado durante la inferencia u otra operación interna. → 500 */
export class InternalError extends Data.TaggedError("InternalError")<{
  readonly message: string
  readonly cause?: unknown
}> {}

export type AppError = ValidationError | NotFoundError | UnrecognizableInputError | ModelUnavailableError | StorageError | InternalError

export interface HttpErrorMapping {
  readonly status: number
  readonly body: ApiError
}

const STATUS: Record<AppError["_tag"], number> = {
  ValidationError: 400,
  NotFoundError: 404,
  UnrecognizableInputError: 422,
  ModelUnavailableError: 503,
  StorageError: 500,
  InternalError: 500,
}

const CODES: Record<AppError["_tag"], string> = {
  ValidationError: "validation_error",
  NotFoundError: "not_found",
  UnrecognizableInputError: "unrecognizable_input",
  ModelUnavailableError: "model_unavailable",
  StorageError: "storage_error",
  InternalError: "internal_error",
}

export const INTERNAL_ERROR_BODY: ApiError = {
  error: "internal_error",
  message: "Ocurrió un error interno en el servidor.",
}

const isAppError = (u: unknown): u is AppError =>
  typeof u === "object" &&
  u !== null &&
  "_tag" in u &&
  typeof (u as { _tag: unknown })._tag === "string" &&
  (u as { _tag: string })._tag in STATUS

/** Traduce un error de dominio a estado HTTP + cuerpo `ApiError` (mensajes en español). */
export const toHttpError = (error: unknown): HttpErrorMapping => {
  if (!isAppError(error)) return { status: 500, body: INTERNAL_ERROR_BODY }
  const status = STATUS[error._tag]
  // Los 500 no exponen detalles internos.
  const message = status === 500 ? INTERNAL_ERROR_BODY.message : error.message
  return { status, body: { error: CODES[error._tag], message } }
}
