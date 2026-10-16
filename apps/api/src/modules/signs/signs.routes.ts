import { Effect } from "effect"
import { Elysia, t } from "elysia"
import type { Runner } from "../../shared/http"
import { FrameSchema, FramesSchema, HandSchema, SignKindSchema } from "../../shared/schemas"
import { SignsService } from "./signs.service"

export const signsRoutes = (run: Runner<SignsService>) =>
  new Elysia({ name: "signs-routes", prefix: "/signs" })
    .get("/lexicon", () => run(Effect.flatMap(SignsService, (s) => s.lexicon)))
    .get("/alphabet", () => run(Effect.flatMap(SignsService, (s) => s.alphabet)))
    .post("/classify", ({ body }) => run(Effect.flatMap(SignsService, (s) => s.classifyHand(body.hand))), {
      body: t.Object({ hand: HandSchema }),
    })
    .post("/recognize", ({ body }) => run(Effect.flatMap(SignsService, (s) => s.recognize(body.frames))), {
      body: t.Object({ frames: FramesSchema }),
    })
    .get("/samples", () => run(Effect.flatMap(SignsService, (s) => s.listSamples)))
    .post(
      "/samples",
      async ({ body, set }) => {
        const result = await run(Effect.flatMap(SignsService, (s) => s.addSample(body)))
        if (!(result instanceof Response)) set.status = 201
        return result
      },
      {
        body: t.Object({
          label: t.String({ minLength: 1, maxLength: 40 }),
          kind: SignKindSchema,
          frames: t.Array(FrameSchema, { minItems: 1, maxItems: 300 }),
        }),
      },
    )
    .delete(
      "/samples/:label",
      async ({ params, set }) => {
        const result = await run(Effect.flatMap(SignsService, (s) => s.deleteSample(params.label)))
        if (result instanceof Response) return result
        set.status = 204
        return null
      },
      { params: t.Object({ label: t.String() }) },
    )
