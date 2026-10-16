import { useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "../../../lib/api"
import { queryKeys } from "../../../lib/queryKeys"

/**
 * Los modelos de voz se cargan de forma perezosa en el servidor: tras usarlos se refresca
 * /health para que el estado de los modelos en la UI no quede obsoleto.
 */
export const useTranscribe = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (audio: Blob) => api.transcribe(audio),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.health() }),
  })
}

export const useSynthesize = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (text: string) => api.synthesize(text),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.health() }),
  })
}
