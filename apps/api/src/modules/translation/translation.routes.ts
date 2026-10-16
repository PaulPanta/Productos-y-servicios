import { Effect } from "effect"
import { Elysia, t } from "elysia"
import type { Runner } from "../../shared/http"
import { SignKindSchema } from "../../shared/schemas"
import { TranslationService } from "./translation.service"

export const translationRoutes = (run: Runner<TranslationService>) =>
  new Elysia({ name: "translation-routes", prefix: "/translate" })
    .post("/text-to-signs", ({ body }) => run(Effect.flatMap(TranslationService, (s) => s.textToSigns(body.text))), {
      body: t.Object({ text: t.String({ maxLength: 2000 }) }),
    })
    .post("/signs-to-text", ({ body }) => run(Effect.flatMap(TranslationService, (s) => s.signsToText(body))), {
      body: t.Object({
        tokens: t.Array(t.Object({ kind: SignKindSchema, label: t.String({ maxLength: 40 }) }), { maxItems: 500 }),
      }),
    })
