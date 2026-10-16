import { describe, expect, test } from "bun:test"
import { Effect, Layer, ManagedRuntime } from "effect"
import {
  InternalError,
  ModelUnavailableError,
  NotFoundError,
  StorageError,
  toHttpError,
  UnrecognizableInputError,
  ValidationError,
} from "../src/shared/errors"
import { runEffect } from "../src/shared/http"

describe("toHttpError", () => {
  test.each([
    [new ValidationError({ message: "mal" }), 400, "validation_error"],
    [new NotFoundError({ message: "no está" }), 404, "not_found"],
    [new UnrecognizableInputError({ message: "sin manos" }), 422, "unrecognizable_input"],
    [new ModelUnavailableError({ model: "m", message: "no disponible" }), 503, "model_unavailable"],
    [new StorageError({ message: "disco" }), 500, "storage_error"],
    [new InternalError({ message: "x" }), 500, "internal_error"],
  ] as const)("%p → %d", (error, status, code) => {
    const mapped = toHttpError(error)
    expect(mapped.status).toBe(status)
    expect(mapped.body.error).toBe(code)
  })

  test("los 4xx conservan el mensaje y los 500 lo ocultan", () => {
    expect(toHttpError(new ValidationError({ message: "Texto vacío" })).body.message).toBe("Texto vacío")
    expect(toHttpError(new StorageError({ message: "ruta /secreta" })).body.message).not.toContain("secreta")
  })

  test("valores desconocidos → 500", () => {
    expect(toHttpError(new Error("boom")).status).toBe(500)
    expect(toHttpError({ _tag: "Otro" }).status).toBe(500)
    expect(toHttpError(null).status).toBe(500)
  })
})

describe("runEffect", () => {
  const runtime = ManagedRuntime.make(Layer.empty)

  test("devuelve el valor en caso de éxito", async () => {
    expect(await runEffect(runtime, Effect.succeed({ ok: true }))).toEqual({ ok: true })
  })

  test("convierte errores etiquetados en Response con ApiError", async () => {
    const res = await runEffect(runtime, Effect.fail(new NotFoundError({ message: "No existe" })))
    expect(res).toBeInstanceOf(Response)
    const r = res as Response
    expect(r.status).toBe(404)
    expect(r.headers.get("content-type")).toContain("application/json")
    expect(await r.json()).toEqual({ error: "not_found", message: "No existe" })
  })

  test("los defectos se convierten en 500 genérico", async () => {
    const original = console.error
    console.error = () => {}
    try {
      const res = (await runEffect(runtime, Effect.die(new Error("bug")))) as Response
      expect(res.status).toBe(500)
      expect((await res.json()).error).toBe("internal_error")
    } finally {
      console.error = original
    }
  })
})
