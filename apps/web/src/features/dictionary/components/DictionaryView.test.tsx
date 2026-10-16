import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { ALPHABET_ENTRIES, LEXICON_ENTRIES } from "../../../test/fixtures"
import { mockFetch } from "../../../test/mockFetch"
import { renderWithProviders } from "../../../test/render"
import { categoryCounts, filterLexicon } from "../utils/lexicon"
import { DictionaryView } from "./DictionaryView"

describe("DictionaryView", () => {
  it("busca señas y las previsualiza en el avatar", async () => {
    const user = userEvent.setup()
    mockFetch({ "GET /signs/lexicon": { json: LEXICON_ENTRIES }, "GET /signs/alphabet": { json: ALPHABET_ENTRIES } })
    renderWithProviders(<DictionaryView />)
    const list = await screen.findByTestId("lexicon-list")
    expect(within(list).getAllByRole("button").length).toBe(Math.min(60, LEXICON_ENTRIES.length))

    await user.type(screen.getByRole("searchbox", { name: "Buscar seña" }), "gracias")
    expect(within(screen.getByTestId("lexicon-list")).getAllByRole("button")).toHaveLength(1)

    await user.click(screen.getByRole("button", { name: "Ver la seña GRACIAS en el avatar" }))
    expect(screen.getByRole("heading", { name: "GRACIAS" })).toBeInTheDocument()
    expect(screen.getByRole("list", { name: "Secuencia de señas" })).toHaveTextContent("GRACIAS")
  })

  it("filtra por categoría y muestra estado vacío", async () => {
    const user = userEvent.setup()
    mockFetch({ "GET /signs/lexicon": { json: LEXICON_ENTRIES }, "GET /signs/alphabet": { json: ALPHABET_ENTRIES } })
    renderWithProviders(<DictionaryView />)
    await screen.findByTestId("lexicon-list")
    await user.selectOptions(screen.getByLabelText("Categoría"), "pronombre")
    const buttons = within(screen.getByTestId("lexicon-list")).getAllByRole("button")
    expect(buttons.length).toBe(LEXICON_ENTRIES.filter((e) => e.category === "pronombre").length)
    await user.type(screen.getByRole("searchbox"), "zzzz")
    expect(screen.getByText("Sin resultados")).toBeInTheDocument()
  })

  it("alfabeto: letra y deletreo", async () => {
    const user = userEvent.setup()
    mockFetch({ "GET /signs/lexicon": { json: LEXICON_ENTRIES }, "GET /signs/alphabet": { json: ALPHABET_ENTRIES } })
    renderWithProviders(<DictionaryView />)
    await user.click(screen.getByRole("tab", { name: "Alfabeto" }))
    const grid = await screen.findByTestId("alphabet-grid")
    await user.click(within(grid).getByRole("button", { name: /^Letra B$/ }))
    expect(screen.getByRole("heading", { name: "Letra B" })).toBeInTheDocument()
    await user.type(screen.getByLabelText("Deletrear una palabra"), "Ñu")
    await user.click(screen.getByRole("button", { name: "Deletrear" }))
    expect(screen.getByRole("list", { name: "Secuencia de señas" })).toHaveTextContent("ÑU")
  })

  it("si el servidor falla usa el léxico local", async () => {
    mockFetch({ "GET /signs/lexicon": new TypeError("offline"), "GET /signs/alphabet": new TypeError("offline") })
    renderWithProviders(<DictionaryView />)
    expect(await screen.findByText(/se muestra el léxico local/)).toBeInTheDocument()
    expect(within(screen.getByTestId("lexicon-list")).getAllByRole("button").length).toBe(Math.min(60, LEXICON_ENTRIES.length))
  })
})

describe("filterLexicon", () => {
  it("ignora acentos y busca en palabras y glosa", () => {
    expect(filterLexicon(LEXICON_ENTRIES, "adiós", "all").map((e) => e.gloss)).toContain("ADIOS")
    expect(filterLexicon(LEXICON_ENTRIES, "buenos dias", "all").map((e) => e.gloss)).toContain("BUENOS-DIAS")
    expect(filterLexicon(LEXICON_ENTRIES, "", "tiempo").every((e) => e.category === "tiempo")).toBe(true)
  })

  it("pagina listas grandes con «Mostrar más» y reinicia al filtrar", async () => {
    const user = userEvent.setup()
    const base = LEXICON_ENTRIES[0]
    if (!base) throw new Error("fixture vacío")
    const many = Array.from({ length: 130 }, (_, i) => ({ ...base, gloss: `SENA-${i}`, words: [`palabra${i}`] }))
    mockFetch({ "GET /signs/lexicon": { json: many }, "GET /signs/alphabet": { json: ALPHABET_ENTRIES } })
    renderWithProviders(<DictionaryView />)
    const count = () => within(screen.getByTestId("lexicon-list")).getAllByRole("button").length
    await screen.findByTestId("lexicon-list")
    expect(count()).toBe(60)
    await user.click(screen.getByRole("button", { name: /Mostrar más \(70 restantes\)/ }))
    expect(count()).toBe(120)
    await user.click(screen.getByRole("button", { name: /Mostrar más \(10 restantes\)/ }))
    expect(count()).toBe(130)
    expect(screen.queryByRole("button", { name: /Mostrar más/ })).not.toBeInTheDocument()
    await user.type(screen.getByRole("searchbox"), "palabra1")
    expect(count()).toBe(41)
  })

  it("categoryCounts cuenta y ordena por etiqueta", () => {
    const counts = categoryCounts(LEXICON_ENTRIES)
    expect(counts.reduce((a, c) => a + c.count, 0)).toBe(LEXICON_ENTRIES.length)
    const labels = counts.map((c) => c.label)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, "es")))
  })
})
