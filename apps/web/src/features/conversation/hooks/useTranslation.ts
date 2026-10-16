import type { SignToken } from "@senas/shared"
import { useMutation } from "@tanstack/react-query"
import { ApiRequestError, api } from "../../../lib/api"
import { type ComposerToken, composeLocally } from "../../recognition/utils/composer"
import { translateLocally } from "../utils/localTranslate"

export type TranslationSource = "server" | "local"

const isOffline = (err: unknown) => err instanceof ApiRequestError && (err.isNetwork || err.status >= 500)

/** Texto → señas. Si el servidor no está disponible usa la traducción local del léxico compartido. */
export const useTextToSigns = () =>
  useMutation({
    mutationFn: async (text: string): Promise<{ tokens: readonly SignToken[]; source: TranslationSource }> => {
      try {
        const res = await api.textToSigns(text)
        return { tokens: res.tokens, source: "server" }
      } catch (err) {
        if (isOffline(err)) return { tokens: translateLocally(text), source: "local" }
        throw err
      }
    },
  })

/** Señas → texto con respaldo local. */
export const useSignsToText = () =>
  useMutation({
    mutationFn: async (tokens: readonly Pick<ComposerToken, "kind" | "label">[]): Promise<{ text: string; source: TranslationSource }> => {
      try {
        const res = await api.signsToText({ tokens: tokens.map(({ kind, label }) => ({ kind, label })) })
        return { text: res.text, source: "server" }
      } catch (err) {
        if (isOffline(err)) return { text: composeLocally(tokens), source: "local" }
        throw err
      }
    },
  })
