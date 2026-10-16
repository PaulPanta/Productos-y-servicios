import { type QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { type ReactNode, useState } from "react"
import { ConversationProvider } from "../features/conversation"
import { createQueryClient } from "../lib/queryClient"
import { SettingsProvider } from "./SettingsProvider"

export function Providers({ children, client }: { readonly children: ReactNode; readonly client?: QueryClient }) {
  const [queryClient] = useState(() => client ?? createQueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <ConversationProvider>{children}</ConversationProvider>
      </SettingsProvider>
    </QueryClientProvider>
  )
}
