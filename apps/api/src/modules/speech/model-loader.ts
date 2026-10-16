import type { ModelStatus } from "@senas/shared"
import { Effect, Option, Ref } from "effect"
import { ModelUnavailableError } from "../../shared/errors"
import { ModelRegistry } from "../health/model-registry.service"

export interface LazyModel<P> {
  /** Devuelve el modelo, cargándolo la primera vez (las llamadas concurrentes esperan la misma carga). */
  readonly get: Effect.Effect<P, ModelUnavailableError>
  /** Inicia la carga en segundo plano sin esperar. */
  readonly warmup: Effect.Effect<void>
  /** Serializa inferencias sobre el mismo modelo (evita saturar la CPU). */
  readonly withModel: <A, E>(f: (model: P) => Effect.Effect<A, E>) => Effect.Effect<A, E | ModelUnavailableError>
}

export interface LazyModelOptions<P> {
  readonly status: Omit<ModelStatus, "state">
  readonly load: () => Promise<P>
}

const errorDetail = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)).slice(0, 300)

/**
 * Carga perezosa de un modelo con estados en el `ModelRegistry` (idle → loading → ready | error).
 * Si la carga falla se puede reintentar en la siguiente petición.
 */
export const makeLazyModel = <P>({ status, load }: LazyModelOptions<P>) =>
  Effect.gen(function* () {
    const registry = yield* ModelRegistry
    yield* registry.register({ ...status, state: "idle" })
    const ref = yield* Ref.make(Option.none<P>())
    const loadLock = yield* Effect.makeSemaphore(1)
    const inferenceLock = yield* Effect.makeSemaphore(1)

    const loadOnce = Effect.gen(function* () {
      const existing = yield* Ref.get(ref)
      if (Option.isSome(existing)) return existing.value
      yield* registry.setState(status.id, "loading")
      const started = Date.now()
      const model = yield* Effect.tryPromise({
        try: load,
        catch: (cause) =>
          new ModelUnavailableError({
            model: status.id,
            message: `El modelo "${status.id}" no está disponible en este momento. Inténtalo de nuevo más tarde.`,
            cause,
          }),
      }).pipe(
        Effect.tapError((e) =>
          Effect.zipRight(
            registry.setState(status.id, "error", errorDetail(e.cause)),
            Effect.logError(`[modelos] fallo al cargar ${status.id}: ${errorDetail(e.cause)}`),
          ),
        ),
      )
      yield* Ref.set(ref, Option.some(model))
      yield* registry.setState(status.id, "ready", `cargado en ${Date.now() - started} ms`)
      yield* Effect.logInfo(`[modelos] ${status.id} listo en ${Date.now() - started} ms`)
      return model
    }).pipe(loadLock.withPermits(1))

    const get: Effect.Effect<P, ModelUnavailableError> = Effect.flatMap(Ref.get(ref), (m) =>
      Option.isSome(m) ? Effect.succeed(m.value) : loadOnce,
    )

    const lazy: LazyModel<P> = {
      get,
      warmup: Effect.asVoid(Effect.forkDaemon(Effect.ignore(get))),
      withModel: (f) => Effect.flatMap(get, (model) => inferenceLock.withPermits(1)(f(model))),
    }
    return lazy
  })
