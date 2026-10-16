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

    test("conversación: columnas y captura", async ({ page }) => {
      await page.goto("/")
      await page.getByLabel("Mensaje en español").fill("Buenos días, ¿cómo estás?")
      await page.getByRole("button", { name: "Traducir a señas" }).click()
      await expect(page.getByTestId("avatar-current-label")).toHaveText("BUENOS-DIAS")
      const deaf = await page.locator(".panel--deaf").boundingBox()
      const hearing = await page.locator(".panel--hearing").boundingBox()
      expect(deaf && hearing).toBeTruthy()
      if (name === "desktop") {
        // Dos columnas lado a lado.
        expect(Math.abs(deaf!.y - hearing!.y)).toBeLessThan(4)
        expect(hearing!.x).toBeGreaterThan(deaf!.x + deaf!.width - 1)
      } else {
        // Apiladas.
        expect(hearing!.y).toBeGreaterThan(deaf!.y + deaf!.height - 1)
      }
      await expectNoHorizontalOverflow(page)
      await page.getByRole("button", { name: "Pausar" }).click()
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
