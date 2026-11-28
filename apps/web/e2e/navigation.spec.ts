import { expect, test } from "@playwright/test"
import { fullShot, VIEWPORTS } from "./helpers"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize(VIEWPORTS.desktop)
})

test("navega por las cuatro páginas desde la barra principal", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "Conversación" })).toBeVisible()
  const nav = page.getByRole("navigation", { name: "Principal" })

  await nav.getByRole("link", { name: "Diccionario" }).click()
  await expect(page).toHaveURL(/\/diccionario$/)
  await expect(page.getByRole("heading", { level: 1, name: "Diccionario" })).toBeVisible()
  await expect(page.getByTestId("lexicon-list")).toBeVisible()
  await fullShot(page, "diccionario-desktop.png")

  await nav.getByRole("link", { name: "Calibración" }).click()
  await expect(page).toHaveURL(/\/calibracion$/)
  await expect(page.getByRole("heading", { level: 1, name: "Calibración" })).toBeVisible()
  await expect(page.getByTestId("sample-list")).toContainText("HOLA")
  await fullShot(page, "calibracion-desktop.png")

  await nav.getByRole("link", { name: "Acerca" }).click()
  await expect(page).toHaveURL(/\/acerca$/)
  await expect(page.getByRole("heading", { level: 1, name: "Acerca de Señas" })).toBeVisible()
  await expect(page.getByText("onnx-community/whisper-base")).toBeVisible()
  await expect(page.getByText("Licencia: Apache-2.0")).toBeVisible()
  await fullShot(page, "acerca-desktop.png")

  await nav.getByRole("link", { name: "Conversación" }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(nav.getByRole("link", { name: "Conversación" })).toHaveAttribute("aria-current", "page")
})

test("muestra el estado del servidor y alerta cuando está apagado", async ({ page }) => {
  await page.unroute("**/api/**")
  await mockApi(page, { offline: true })
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await expect(page.getByRole("link", { name: /Servidor sin conexión/ })).toBeVisible()
  await expect(page.getByText("No hay conexión con el servidor")).toBeVisible()
  // Aun sin servidor, el avatar traduce con el léxico local.
  await page.getByLabel("Mensaje en español").fill("gracias")
  await page.getByRole("button", { name: "Traducir a señas" }).click()
  await expect(page.getByRole("list", { name: "Secuencia de señas" })).toContainText("GRACIAS")
})

test("calibración: grabar requiere cámara y se pueden borrar muestras", async ({ page }) => {
  await page.goto("/calibracion")
  await expect(page.getByRole("button", { name: "Grabar muestra" })).toBeDisabled()
  await page.getByRole("button", { name: "Eliminar muestras de HOLA" }).click()
  await expect(page.getByTestId("sample-list")).not.toContainText("HOLA")
})
