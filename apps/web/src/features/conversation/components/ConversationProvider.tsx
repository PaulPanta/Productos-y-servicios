import type { SignToken } from "@senas/shared"
import { type ReactNode, useCallback, useMemo, useState } from "react"
import { type AvatarRequest, ConversationContext, type ConversationMessage, type NewMessage } from "../utils/context"

export function ConversationProvider({ children }: { readonly children: ReactNode }) {
  const [messages, setMessages] = useState<readonly ConversationMessage[]>([])
  const [avatar, setAvatar] = useState<AvatarRequest>({ tokens: [], playId: 0, text: "" })

  const addMessage = useCallback((m: NewMessage) => {
    setMessages((prev) => [...prev, { ...m, id: (prev.at(-1)?.id ?? 0) + 1, createdAt: Date.now() }])
  }, [])

  const clear = useCallback(() => {
    setMessages((prev) => {
      for (const m of prev) if (m.audioUrl) URL.revokeObjectURL(m.audioUrl)
      return []
    })
  }, [])

  const playOnAvatar = useCallback((tokens: readonly SignToken[], text: string) => {
    setAvatar((a) => ({ tokens, text, playId: a.playId + 1 }))
  }, [])

  const value = useMemo(() => ({ messages, avatar, addMessage, clear, playOnAvatar }), [messages, avatar, addMessage, clear, playOnAvatar])
  return <ConversationContext value={value}>{children}</ConversationContext>
}
