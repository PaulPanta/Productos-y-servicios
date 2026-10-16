import type { ApiError } from "@senas/shared"
import { Cause, type Effect, Exit, type ManagedRuntime } from "effect"
import { type HttpErrorMapping, INTERNAL_ERROR_BODY, toHttpError } from "./errors"

/** Respuesta JSON de error con el contrato `ApiError`. */
export const errorResponse = ({ status, body }: HttpErrorMapping): Response =>
  new Response(JSON.stringify(body satisfies ApiError), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  })

/** Convierte el `Exit` fallido de un efecto en una respuesta HTTP. */
export const exitFailureToResponse = <E>(cause: Cause.Cause<E>): Response => {
  const failure = Cause.failureOption(cause)
  if (failure._tag === "Some") return errorResponse(toHttpError(failure.value))
  if (!Cause.isInterruptedOnly(cause)) console.error(`[api] defecto no controlado:\n${Cause.pretty(cause)}`)
  return errorResponse({ status: 500, body: INTERNAL_ERROR_BODY })
}

/**
 * Ejecuta un efecto de negocio en el `ManagedRuntime` de la app y devuelve su valor, o
 * una `Response` de error con el estado HTTP correspondiente al error etiquetado.
 */
export const runEffect = async <A, E, R>(
  runtime: ManagedRuntime.ManagedRuntime<R, unknown>,
  effect: Effect.Effect<A, E, R>,
): Promise<A | Response> => {
  const exit = await runtime.runPromiseExit(effect)
  return Exit.isSuccess(exit) ? exit.value : exitFailureToResponse(exit.cause)
}

export type Runner<R> = <A, E>(effect: Effect.Effect<A, E, R>) => Promise<A | Response>

export const makeRunner =
  <R>(runtime: ManagedRuntime.ManagedRuntime<R, unknown>): Runner<R> =>
  (effect) =>
    runEffect(runtime, effect)
