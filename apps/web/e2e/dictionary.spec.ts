import { expect, test } from "@playwright/test"
import { LEXICON } from "@senas/shared"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test("busca una seña y la previsualiza en el avatar", async ({ page }) => {
  await page.goto("/diccionario")
  const list = page.getByTestId("lexicon-list")
  await expect(list.getByRole("button")).toHaveCount(60)
  await expect(page.getByRole("button", { name: `Mostrar más (${LEXICON.length - 60} restantes)` })).toBeVisible()
  await page.getByRole("searchbox", { name: "Buscar seña" }).fill("familia")
  await expect(list.getByRole("button")).toHaveCount(1)
  await list.getByRole("button", { name: "Ver la seña FAMILIA en el avatar" }).click()
  await expect(page.getByRole("heading", { name: "FAMILIA" })).toBeVisible()
  await expect(page.getByTestId("avatar-current-label")).toHaveText("FAMILIA")
})

test("filtra por categoría y deletrea desde el alfabeto", async ({ page }) => {
  await page.goto("/diccionario")
  await page.getByLabel("Categoría").selectOption("saludo")
  await expect(page.getByTestId("lexicon-list").getByRole("button")).toHaveCount(LEXICON.filter((s) => s.category === "saludo").length)
  await page.getByRole("tab", { name: "Alfabeto" }).click()
  await expect(page.getByTestId("alphabet-grid").getByRole("button")).toHaveCount(29)
  await page.getByLabel("Deletrear una palabra").fill("Sol")
  await page.getByRole("button", { name: "Deletrear" }).click()
  await expect(page.getByTestId("avatar-current-label")).toHaveText(/^[SOL]$/)
  await expect(page.getByRole("list", { name: "Secuencia de señas" })).toContainText("SOL")
})
