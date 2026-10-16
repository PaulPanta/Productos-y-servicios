import type { AddSampleRequest } from "@senas/shared"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "../../../lib/api"
import { queryKeys } from "../../../lib/queryKeys"

export const useSamples = () => useQuery({ queryKey: queryKeys.samples(), queryFn: ({ signal }) => api.samples(signal) })

export const useAddSample = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AddSampleRequest) => api.addSample(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.samples() }),
  })
}

export const useDeleteSample = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (label: string) => api.deleteSample(label),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.samples() }),
  })
}
