import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { CAPTURAS, VIEWPORTS } from "./helpers"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize(VIEWPORTS.desktop)
})

test("texto → avatar: el subtítulo recorre glosas y letras", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await page.getByLabel("Mensaje en español").fill("Hola, me llamo Ana")
  await page.getByRole("button", { name: "Traducir a señas" }).click()

  const track = page.getByRole("list", { name: "Secuencia de señas" })
  await expect(track).toContainText("HOLA")
  await expect(track).toContainText("NOMBRE")
  await expect(track).toContainText("ANA")

  const label = page.getByTestId("avatar-current-label")
  await expect(label).toHaveText("HOLA")
  await page.addStyleTag({ content: ".app-header{position:relative !important}" })
  await page.locator(".avatar-player").screenshot({ path: join(CAPTURAS, "avatar-senando.png") })
  await expect(label).toHaveText("NOMBRE", { timeout: 6000 })
  await expect(label).toHaveText(/^[AN]$/, { timeout: 6000 })
  await expect(page.getByTestId("avatar-caption")).toContainText("Traducción terminada", { timeout: 8000 })

  // El mensaje queda en la conversación y se puede repetir en el avatar.
  await expect(page.getByTestId("timeline")).toContainText("Hola, me llamo Ana")
  await page.getByRole("button", { name: "Repetir en el avatar" }).click()
  await expect(label).toHaveText("HOLA")
})

test("controles del avatar: pausa, repetir y velocidad", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await page.getByLabel("Mensaje en español").fill("gracias")
  await page.keyboard.press("Control+Enter")
  await expect(page.getByTestId("avatar-current-label")).toHaveText("GRACIAS")
  await page.getByRole("button", { name: "Pausar" }).click()
  await expect(page.getByRole("button", { name: "Reproducir" })).toBeVisible()
  const speed = page.getByRole("slider", { name: /Velocidad/ })
  await speed.focus()
  await page.keyboard.press("ArrowRight")
  await expect(speed).toHaveAttribute("aria-valuetext", "1.25×")
  await page.getByRole("button", { name: "Repetir desde el inicio" }).click()
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible()
})

test("el interruptor de vectorización oculta y muestra el overlay", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Activar cámara" }).click()
  await expect(page.getByRole("button", { name: "Apagar" })).toBeVisible({ timeout: 20_000 })
  const overlay = page.getByTestId("landmark-overlay")
  const panel = page.getByTestId("vector-panel")
  await expect(overlay).toBeVisible()
  await expect(panel).toBeVisible()

  const sw = page.getByRole("switch", { name: "Visualizar vectorización" })
  await expect(sw).toHaveAttribute("aria-checked", "true")
  await sw.click()
  await expect(sw).toHaveAttribute("aria-checked", "false")
  await expect(overlay).toHaveCount(0)
  await expect(panel).toHaveCount(0)

  await sw.press("Space")
  await expect(sw).toHaveAttribute("aria-checked", "true")
  await expect(page.getByTestId("landmark-overlay")).toBeVisible()
  await expect(page.getByTestId("vector-panel")).toBeVisible()

  // La preferencia persiste tras recargar.
  await sw.click()
  await page.reload()
  await expect(page.getByRole("switch", { name: "Visualizar vectorización" })).toHaveAttribute("aria-checked", "false")
})

test("voz → texto: grabar con micrófono simulado transcribe y traduce", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await page.getByRole("button", { name: "Hablar", exact: true }).click()
  await expect(page.getByRole("button", { name: "Detener" })).toBeVisible()
  await page.waitForTimeout(800)
  await page.getByRole("button", { name: "Detener" }).click()
  await expect(page.getByTestId("timeline")).toContainText("Hola, gracias")
  await expect(page.getByRole("list", { name: "Secuencia de señas" })).toContainText("GRACIAS")
})
