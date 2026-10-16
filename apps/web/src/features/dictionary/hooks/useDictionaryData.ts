import { useQuery } from "@tanstack/react-query"
import { api } from "../../../lib/api"
import { queryKeys } from "../../../lib/queryKeys"

export const useLexicon = () =>
  useQuery({ queryKey: queryKeys.lexicon(), queryFn: ({ signal }) => api.lexicon(signal), staleTime: Infinity })

export const useAlphabet = () =>
  useQuery({ queryKey: queryKeys.alphabet(), queryFn: ({ signal }) => api.alphabet(signal), staleTime: Infinity })
