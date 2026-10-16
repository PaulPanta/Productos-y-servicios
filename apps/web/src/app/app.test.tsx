import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RouterProvider } from "react-router-dom"
import { describe, expect, it } from "vitest"
import { ALPHABET_ENTRIES, HEALTH_READY, LEXICON_ENTRIES } from "../test/fixtures"
import { mockFetch } from "../test/mockFetch"
import { createTestQueryClient } from "../test/render"
import { Providers } from "./Providers"
import { createTestRouter } from "./router"

const setup = (path = "/") => {
  mockFetch({
    "GET /health": { json: { ...HEALTH_READY, models: [HEALTH_READY.models[0]!] } },
    "GET /signs/lexicon": { json: LEXICON_ENTRIES },
    "GET /signs/alphabet": { json: ALPHABET_ENTRIES },
    "GET /signs/samples": { json: [] },
  })
  const router = createTestRouter(path)
  render(
    <Providers client={createTestQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  )
  return router
}

describe("App", () => {
  it("navega entre las 4 páginas", async () => {
    const user = userEvent.setup()
    setup()
    expect(await screen.findByRole("heading", { level: 1, name: "Conversación" })).toBeInTheDocument()
    await user.click(screen.getByRole("link", { name: "Diccionario" }))
    expect(await screen.findByRole("heading", { level: 1, name: "Diccionario" })).toBeInTheDocument()
    await user.click(screen.getByRole("link", { name: "Calibración" }))
    expect(await screen.findByRole("heading", { level: 1, name: "Calibración" })).toBeInTheDocument()
    await user.click(screen.getByRole("link", { name: "Acerca" }))
    expect(await screen.findByRole("heading", { level: 1, name: "Acerca de Señas" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Acerca" })).toHaveAttribute("aria-current", "page")
  })

  it("el interruptor de vectorización oculta y muestra el overlay y el panel", async () => {
    const user = userEvent.setup()
    setup()
    const sw = await screen.findByRole("switch", { name: "Visualizar vectorización" })
    expect(screen.getByTestId("vector-panel")).toBeInTheDocument()
    expect(screen.getByTestId("landmark-overlay")).toBeInTheDocument()
    await user.click(sw)
    expect(sw).toHaveAttribute("aria-checked", "false")
    expect(screen.queryByTestId("vector-panel")).not.toBeInTheDocument()
    expect(screen.queryByTestId("landmark-overlay")).not.toBeInTheDocument()
    await user.click(sw)
    expect(screen.getByTestId("vector-panel")).toBeInTheDocument()
  })

  it("persiste las preferencias en localStorage", async () => {
    const user = userEvent.setup()
    setup()
    await user.click(await screen.findByRole("switch", { name: "Audio automático" }))
    expect(JSON.parse(localStorage.getItem("senas.settings.v1") ?? "{}")).toMatchObject({ autoplayAudio: false })
  })

  it("ruta desconocida muestra 404", async () => {
    setup("/no-existe")
    expect(await screen.findByText("Página no encontrada")).toBeInTheDocument()
  })
})
