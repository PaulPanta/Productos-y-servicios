import type { HealthResponse } from "@senas/shared"
import { Clock, Context, Effect, Layer } from "effect"
import { ModelRegistry } from "./model-registry.service"

export interface HealthServiceShape {
  readonly check: Effect.Effect<HealthResponse>
}

export class HealthService extends Context.Tag("@senas/api/HealthService")<HealthService, HealthServiceShape>() {
  static readonly Live = Layer.effect(
    HealthService,
    Effect.gen(function* () {
      const registry = yield* ModelRegistry
      const startedAt = yield* Clock.currentTimeMillis
      return {
        check: Effect.gen(function* () {
          const now = yield* Clock.currentTimeMillis
          const models = yield* registry.list
          return { status: "ok" as const, uptimeMs: now - startedAt, models }
        }),
      }
    }),
  )
}
