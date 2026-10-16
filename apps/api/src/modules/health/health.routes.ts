import { Effect } from "effect"
import { Elysia } from "elysia"
import type { Runner } from "../../shared/http"
import { HealthService } from "./health.service"

export const healthRoutes = (run: Runner<HealthService>) =>
  new Elysia({ name: "health-routes" }).get("/health", () => run(Effect.flatMap(HealthService, (s) => s.check)), {
    detail: { summary: "Estado del servicio y de los modelos" },
  })
