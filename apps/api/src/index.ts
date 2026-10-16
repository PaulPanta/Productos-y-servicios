import { Effect, ManagedRuntime } from "effect"
import { createApp } from "./app"
import { AppLayer } from "./layers"
import { AppConfig } from "./shared/config"

const runtime = ManagedRuntime.make(AppLayer)
const config = await runtime.runPromise(AppConfig)
const app = createApp(runtime, { corsOrigin: config.corsOrigin }).listen({ port: config.port, maxRequestBodySize: 12 * 1024 * 1024 })

await runtime.runPromise(Effect.logInfo(`API de señas escuchando en http://localhost:${config.port}/api`))

const shutdown = async () => {
  await app.stop()
  await runtime.dispose()
  process.exit(0)
}
process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)
