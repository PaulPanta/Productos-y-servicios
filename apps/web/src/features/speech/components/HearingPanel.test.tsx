import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { mockFetch } from "../../../test/mockFetch"
import { renderWithProviders } from "../../../test/render"
import { ConversationTimeline } from "../../conversation"
import { HearingPanel } from "./HearingPanel"

const ui = (
  <>
    <HearingPanel />
    <ConversationTimeline />
  </>
)

describe("HearingPanel", () => {
  it("texto → señas: el avatar muestra la glosa y el mensaje entra en la conversación", async () => {
    const user = userEvent.setup()
    mockFetch({
      "POST /translate/text-to-signs": {
        json: {
          text: "hola ana",
          normalized: "hola ana",
          tokens: [
            { type: "sign", word: "hola", gloss: "HOLA" },
            { type: "fingerspell", word: "ana", letters: ["A", "N", "A"] },
          ],
        },
      },
    })
    renderWithProviders(ui)
    expect(screen.getByText("La conversación está vacía")).toBeInTheDocument()
    const button = screen.getByRole("button", { name: "Traducir a señas" })
    expect(button).toBeDisabled()
    await user.type(screen.getByLabelText("Mensaje en español"), "hola ana")
    await user.click(button)

    const list = await screen.findByRole("list", { name: "Secuencia de señas" })
    expect(list).toHaveTextContent("HOLA")
    expect(list).toHaveTextContent("ANA")
    expect(await screen.findByTestId("avatar-current-label", undefined, { timeout: 3000 })).toHaveTextContent(/HOLA|A|N/)
    expect(screen.getByTestId("timeline")).toHaveTextContent("hola ana")
    expect(screen.getByRole("button", { name: "Repetir en el avatar" })).toBeInTheDocument()
    expect(screen.getByLabelText("Mensaje en español")).toHaveValue("")
  })

  it("usa la traducción local si el servidor no responde", async () => {
    const user = userEvent.setup()
    mockFetch({ "POST /translate/text-to-signs": new TypeError("Failed to fetch") })
    renderWithProviders(ui)
    await user.type(screen.getByLabelText("Mensaje en español"), "gracias{Control>}{Enter}{/Control}")
    expect(await screen.findByRole("list", { name: "Secuencia de señas" })).toHaveTextContent("GRACIAS")
    expect(screen.getByText(/Traducción local/)).toBeInTheDocument()
  })

  it("muestra el error del servidor sin romper la UI", async () => {
    const user = userEvent.setup()
    mockFetch({ "POST /translate/text-to-signs": { status: 400, json: { error: "validation_error", message: "Texto demasiado largo" } } })
    renderWithProviders(ui)
    await user.type(screen.getByLabelText("Mensaje en español"), "x")
    await user.click(screen.getByRole("button", { name: "Traducir a señas" }))
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Texto demasiado largo"))
  })
})
