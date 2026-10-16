import { Effect } from "effect"
import { Elysia, t } from "elysia"
import type { Runner } from "../../shared/http"
import { ModelRegistry } from "../health/model-registry.service"
import { SpeechToText } from "./speech-to-text.service"
import { TextToSpeech } from "./text-to-speech.service"

export const speechRoutes = (run: Runner<SpeechToText | TextToSpeech | ModelRegistry>) =>
  new Elysia({ name: "speech-routes", prefix: "/speech" })
    .post(
      "/transcribe",
      async ({ body }) => {
        const bytes = new Uint8Array(await body.audio.arrayBuffer())
        return run(Effect.flatMap(SpeechToText, (s) => s.transcribe(bytes)))
      },
      { body: t.Object({ audio: t.File({ maxSize: "10m" }) }) },
    )
    .post(
      "/synthesize",
      async ({ body }) => {
        const result = await run(Effect.flatMap(TextToSpeech, (s) => s.synthesize(body.text)))
        if (result instanceof Response) return result
        return new Response(result, {
          headers: { "content-type": "audio/wav", "content-length": String(result.byteLength), "cache-control": "no-store" },
        })
      },
      { body: t.Object({ text: t.String({ maxLength: 2000 }) }) },
    )
    .post("/warmup", async ({ set }) => {
      const result = await run(
        Effect.gen(function* () {
          const stt = yield* SpeechToText
          const tts = yield* TextToSpeech
          yield* stt.warmup
          yield* tts.warmup
          const registry = yield* ModelRegistry
          const models = yield* registry.list
          return { status: "accepted" as const, models: models.filter((m) => m.task !== "sign-recognition") }
        }),
      )
      if (!(result instanceof Response)) set.status = 202
      return result
    })
