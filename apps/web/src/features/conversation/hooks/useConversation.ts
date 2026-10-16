import { useContext } from "react"
import { ConversationContext, type ConversationContextValue } from "../utils/context"

export const useConversation = (): ConversationContextValue => {
  const ctx = useContext(ConversationContext)
  if (!ctx) throw new Error("useConversation debe usarse dentro de <ConversationProvider>")
  return ctx
}
