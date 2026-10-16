import type { SampleSummary } from "@senas/shared"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { mockFetch } from "../../../test/mockFetch"
import { renderWithProviders } from "../../../test/render"
import { SampleList } from "./SampleList"

describe("SampleList", () => {
  it("lista muestras y elimina por etiqueta (invalida la consulta)", async () => {
    const user = userEvent.setup()
    let samples: SampleSummary[] = [
      { label: "A", kind: "letter", count: 3 },
      { label: "HOLA", kind: "word", count: 1 },
    ]
    mockFetch({
      "GET /signs/samples": () => ({ json: samples }),
      "DELETE /signs/samples/A": () => {
        samples = samples.filter((s) => s.label !== "A")
        return { status: 204 }
      },
    })
    renderWithProviders(<SampleList />)
    const list = await screen.findByTestId("sample-list")
    expect(within(list).getAllByRole("listitem")).toHaveLength(2)
    expect(within(list).getByText("3 muestras")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Eliminar muestras de A" }))
    await waitFor(() => expect(within(screen.getByTestId("sample-list")).getAllByRole("listitem")).toHaveLength(1))
  })

  it("estado vacío", async () => {
    mockFetch({ "GET /signs/samples": { json: [] } })
    renderWithProviders(<SampleList />)
    expect(await screen.findByText("Todavía no hay muestras")).toBeInTheDocument()
  })

  it("error con reintento", async () => {
    mockFetch({ "GET /signs/samples": new TypeError("offline") })
    renderWithProviders(<SampleList />)
    expect(await screen.findByText("No se pudieron cargar las muestras")).toBeInTheDocument()
  })
})
