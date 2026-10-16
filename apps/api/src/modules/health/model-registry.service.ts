import type { ModelStatus } from "@senas/shared"
import { Context, Effect, Layer, Ref } from "effect"

export const SIGN_RECOGNIZER_STATUS: ModelStatus = {
  id: "lsp-sign-recognizer",
  task: "sign-recognition",
  source: "Plantillas LSP paramétricas + k-NN (packages/shared)",
  license: "Propio del proyecto",
  state: "ready",
}

export interface ModelRegistryShape {
  /** Registra (o reemplaza) un modelo. */
  readonly register: (status: ModelStatus) => Effect.Effect<void>
  /** Actualiza el estado de un modelo registrado. */
  readonly setState: (id: string, state: ModelStatus["state"], detail?: string) => Effect.Effect<void>
  readonly list: Effect.Effect<readonly ModelStatus[]>
  readonly get: (id: string) => Effect.Effect<ModelStatus | undefined>
}

/** Registro en memoria del estado de los modelos (idle → loading → ready | error). */
export class ModelRegistry extends Context.Tag("@senas/api/ModelRegistry")<ModelRegistry, ModelRegistryShape>() {
  static readonly Live = Layer.effect(
    ModelRegistry,
    Effect.gen(function* () {
      const ref = yield* Ref.make(new Map<string, ModelStatus>([[SIGN_RECOGNIZER_STATUS.id, SIGN_RECOGNIZER_STATUS]]))
      return {
        register: (status) => Ref.update(ref, (m) => new Map(m).set(status.id, status)),
        setState: (id, state, detail) =>
          Ref.update(ref, (m) => {
            const current = m.get(id)
            if (!current) return m
            const { detail: _old, ...rest } = current
            return new Map(m).set(id, detail === undefined ? { ...rest, state } : { ...rest, state, detail })
          }),
        list: Effect.map(Ref.get(ref), (m) => [...m.values()]),
        get: (id) => Effect.map(Ref.get(ref), (m) => m.get(id)),
      }
    }),
  )
}
