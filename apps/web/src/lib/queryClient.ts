import { QueryClient } from "@tanstack/react-query"
import { ApiRequestError } from "./api"

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // No reintentar errores 4xx; la red caída se reintenta pocas veces.
          if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500) return false
          return failureCount < 1
        },
      },
      mutations: { retry: false },
    },
  })
