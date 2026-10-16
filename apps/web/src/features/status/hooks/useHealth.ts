import type { HealthResponse, ModelStatus } from "@senas/shared"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "../../../lib/api"
import { queryKeys } from "../../../lib/queryKeys"

export const isModelPending = (m: ModelStatus) => m.state === "loading" || m.state === "idle"

/** Intervalo de sondeo: rápido mientras los modelos cargan, lento cuando todo está listo. */
export const healthRefetchInterval = (data: HealthResponse | undefined, failed: boolean): number => {
  if (failed) return 5_000
  if (!data) return 3_000
  return data.models.some((m) => m.state === "loading") ? 1_500 : 20_000
}

export const useHealth = () =>
  useQuery({
    queryKey: queryKeys.health(),
    queryFn: ({ signal }) => api.health(signal),
    refetchInterval: (query) => healthRefetchInterval(query.state.data, query.state.status === "error"),
    staleTime: 1_000,
    retry: false,
  })

export type BackendState = "checking" | "offline" | "loading" | "idle" | "ready" | "degraded"

export const backendState = (data: HealthResponse | undefined, isError: boolean, isPending: boolean): BackendState => {
  if (isPending) return "checking"
  if (isError || !data) return "offline"
  if (data.models.some((m) => m.state === "error")) return "degraded"
  if (data.models.some((m) => m.state === "loading")) return "loading"
  // Modelos perezosos: se cargan al primer uso o con /speech/warmup.
  if (data.models.some((m) => m.state === "idle")) return "idle"
  return "ready"
}

export const useBackendState = () => {
  const health = useHealth()
  return { ...health, state: backendState(health.data, health.isError, health.isPending) }
}

export const useWarmup = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.warmup,
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.health() }),
  })
}
