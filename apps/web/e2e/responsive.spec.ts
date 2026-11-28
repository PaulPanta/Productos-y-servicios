import { expect, test } from "@playwright/test"
import { expectNoHorizontalOverflow, fullShot, VIEWPORTS } from "./helpers"
import { mockApi } from "./mockApi"

const PAGES = [
  { path: "/", heading: "Conversación" },
  { path: "/diccionario", heading: "Diccionario" },
  { path: "/calibracion", heading: "Calibración" },
  { path: "/acerca", heading: "Acerca de Señas" },
] as const

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`${name} ${viewport.width}x${viewport.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await mockApi(page)
      await page.setViewportSize(viewport)
    })

    for (const p of PAGES) {
      test(`sin desbordamiento horizontal en ${p.path}`, async ({ page }) => {
        await page.goto(p.path)
        await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible()
        await expectNoHorizontalOverflow(page)
      })
    }

    test("conversación: deslizador entre las dos partes y captura", async ({ page }) => {
      await page.goto("/")
      await page.getByRole("tab", { name: /Persona oyente/ }).click()
      await page.getByLabel("Mensaje en español").fill("Buenos días, ¿cómo estás?")
      await page.getByRole("button", { name: "Traducir a señas" }).click()
      await expect(page.getByTestId("avatar-current-label")).toHaveText("BUENOS-DIAS")
      await page.getByRole("button", { name: "Pausar" }).click()
      // Una sola parte a la vez: la oyente (activa) cabe en el ancho y la sorda queda fuera de la vista.
      const viewport = page.viewportSize()!
      const hearing = await page.locator(".panel--hearing").boundingBox()
      expect(hearing).toBeTruthy()
      expect(hearing!.x).toBeGreaterThanOrEqual(0)
      expect(hearing!.x + hearing!.width).toBeLessThanOrEqual(viewport.width + 1)
      await expect(page.locator("#duo-panel-deaf")).toHaveAttribute("inert", "")
      // Volver a la persona sorda con el botón.
      await page.getByRole("tab", { name: /Persona sorda/ }).click()
      await expect(page.locator("#duo-panel-hearing")).toHaveAttribute("inert", "")
      await expect(page.locator(".panel--deaf")).toBeInViewport()
      await page.getByRole("tab", { name: /Persona oyente/ }).click()
      await expect(page.locator(".panel--hearing")).toBeInViewport()
      await expectNoHorizontalOverflow(page)
      await fullShot(page, `conversacion-${name}.png`)
    })
  })
}

test("sin desbordamiento a 360 px", async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize({ width: 360, height: 740 })
  for (const p of PAGES) {
    await page.goto(p.path)
    await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible()
    await expectNoHorizontalOverflow(page)
  }
})
