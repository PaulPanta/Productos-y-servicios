import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { CAPTURAS, VIEWPORTS } from "./helpers"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.setViewportSize(VIEWPORTS.desktop)
})

const avatar3d = (page: import("@playwright/test").Page) => page.getByTestId("avatar3d")

test("el avatar 3D carga el modelo VRM, renderiza y se puede cambiar a 2D", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await expect(page.getByRole("tab", { name: "3D" })).toHaveAttribute("aria-selected", "true")
  await expect(avatar3d(page)).toHaveAttribute("data-state", "ready", { timeout: 40_000 })
  const canvas = avatar3d(page).locator("canvas")
  await expect(canvas).toBeVisible()
  // Un lienzo vacío produce un PNG diminuto; el avatar dibujado, uno grande.
  const shot = await avatar3d(page).screenshot()
  expect(shot.byteLength).toBeGreaterThan(40_000)

  // Los controles y subtítulos funcionan igual con el render 3D.
  await page.getByLabel("Mensaje en español").fill("gracias")
  await page.keyboard.press("Control+Enter")
  await expect(page.getByTestId("avatar-current-label")).toHaveText("GRACIAS")

  await page.getByRole("tab", { name: "2D" }).click()
  await expect(avatar3d(page)).toHaveCount(0)
  await expect(page.locator(".avatar-figure")).toBeVisible()
  await expect(page.getByRole("button", { name: "Repetir desde el inicio" })).toBeEnabled()

  // La preferencia persiste.
  await page.reload()
  await expect(page.getByRole("tab", { name: "2D" })).toHaveAttribute("aria-selected", "true")
  await page.getByRole("tab", { name: "3D" }).click()
  await expect(avatar3d(page)).toHaveAttribute("data-state", "ready", { timeout: 40_000 })
})

test("si el modelo no carga, vuelve al avatar 2D con un aviso", async ({ page }) => {
  await page.route("**/models/avatar.vrm", (route) => route.fulfill({ status: 404, body: "" }))
  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await expect(page.getByText("Avatar 3D no disponible")).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText("No se pudo cargar el modelo 3D; se muestra el avatar 2D.")).toBeVisible()
  await expect(page.locator(".avatar-figure")).toBeVisible()
})

const POSES = [
  ["reposo", "avatar3d-reposo.png"],
  ["A", "avatar3d-letra-a.png"],
  ["L", "avatar3d-letra-l.png"],
  ["V", "avatar3d-letra-v.png"],
  ["Y", "avatar3d-letra-y.png"],
  ["B", "avatar3d-letra-b.png"],
  ["HOLA", "avatar3d-hola.png"],
  ["GRACIAS", "avatar3d-gracias.png"],
  ["YO", "avatar3d-yo.png"],
] as const

test.describe("capturas de poses del avatar 3D", () => {
  test.use({ deviceScaleFactor: 2 })
  for (const [pose, file] of POSES) {
    test(`pose ${pose}`, async ({ page }) => {
      // `?pose=` congela la pose (sólo en desarrollo) para capturarla.
      await page.goto(`/?pose=${pose}`)
      await expect(avatar3d(page)).toHaveAttribute("data-state", "ready", { timeout: 40_000 })
      await page.waitForTimeout(600)
      await avatar3d(page).screenshot({ path: join(CAPTURAS, file) })
    })
  }
})
