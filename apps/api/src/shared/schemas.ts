import { t } from "elysia"

/** Esquemas de validación HTTP (Elysia `t`) que reflejan los contratos de `@senas/shared`. */

export const Vec3Schema = t.Object({ x: t.Number(), y: t.Number(), z: t.Number() })

export const HandSchema = t.Object({
  handedness: t.Union([t.Literal("Left"), t.Literal("Right")]),
  // La longitud exacta (21) se valida en el servicio para devolver un mensaje claro.
  landmarks: t.Array(Vec3Schema, { maxItems: 64 }),
  score: t.Optional(t.Number()),
})

export const AnchorsSchema = t.Object({
  nose: Vec3Schema,
  leftShoulder: Vec3Schema,
  rightShoulder: Vec3Schema,
})

export const FrameSchema = t.Object({
  t: t.Number(),
  hands: t.Array(HandSchema, { maxItems: 4 }),
  anchors: t.Optional(AnchorsSchema),
})

export const FramesSchema = t.Array(FrameSchema, { maxItems: 600 })

export const SignKindSchema = t.Union([t.Literal("letter"), t.Literal("word")])
