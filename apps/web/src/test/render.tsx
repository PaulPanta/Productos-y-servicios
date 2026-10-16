import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render } from "@testing-library/react"
import type { ReactElement, ReactNode } from "react"
import { MemoryRouter } from "react-router-dom"
import { SettingsProvider } from "../app/SettingsProvider"
import type { Settings } from "../app/settings"
import { ConversationProvider } from "../features/conversation"

export const createTestQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } })

interface Options {
  readonly route?: string
  readonly settings?: Partial<Settings>
  readonly client?: QueryClient
}

/** Renderiza con QueryClient, preferencias, conversación y router en memoria. */
export const renderWithProviders = (ui: ReactElement, { route = "/", settings, client = createTestQueryClient() }: Options = {}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <SettingsProvider initial={settings}>
        <ConversationProvider>
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </ConversationProvider>
      </SettingsProvider>
    </QueryClientProvider>
  )
  return { client, ...render(ui, { wrapper: Wrapper }) }
}
