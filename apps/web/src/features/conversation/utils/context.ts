import type { SignToken } from "@senas/shared"
import { createContext } from "react"

export type Speaker = "deaf" | "hearing"

export interface ConversationMessage {
  readonly id: number
  readonly from: Speaker
  readonly text: string
  readonly createdAt: number
  /** Señas reconocidas (persona sorda) como etiquetas. */
  readonly signs?: readonly string[]
  /** Tokens para el avatar (persona oyente). */
  readonly tokens?: readonly SignToken[]
  /** Audio sintetizado (object URL). */
  readonly audioUrl?: string
}

export type NewMessage = Omit<ConversationMessage, "id" | "createdAt">

export interface AvatarRequest {
  readonly tokens: readonly SignToken[]
  readonly playId: number
  readonly text: string
}

export interface ConversationContextValue {
  readonly messages: readonly ConversationMessage[]
  readonly avatar: AvatarRequest
  readonly addMessage: (m: NewMessage) => void
  readonly clear: () => void
  readonly playOnAvatar: (tokens: readonly SignToken[], text: string) => void
}

export const ConversationContext = createContext<ConversationContextValue | null>(null)
