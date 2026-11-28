import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { CAPTURAS, VIEWPORTS } from "../helpers"

/**
 * E2E con mano REAL y backend REAL (sin mocks): la cámara falsa de Chromium reproduce una foto
 * de una mano haciendo "V" (e2e/fixtures/mano-v.jpg). Ejecutar con: REAL_E2E=1 bun run e2e
 */

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop)
})

test("MediaPipe detecta la mano real y muestra su vectorización (y se puede desactivar)", async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto("/")
  await page.getByRole("button", { name: "Activar cámara" }).click()

  // Vista previa en el navegador (k-NN con plantillas, SIN calibrar) sobre landmarks reales.
  // La "V" de la foto está poco abierta: sin calibración se confunde con su vecina "U".
  await expect(page.getByTestId("live-letter")).toHaveText(/^[UV]$/, { timeout: 60_000 })
  await expect(page.getByTestId("vector-panel")).not.toContainText("Sin mano detectada")
  await expect(page.getByTestId("landmark-overlay")).toBeVisible()

  await page.addStyleTag({ content: ".app-header{position:relative !important}" })
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(CAPTURAS, "vectorizacion-mano-real.png"), fullPage: true })

  await page.getByRole("switch", { name: "Visualizar vectorización" }).click()
  await expect(page.getByTestId("landmark-overlay")).toBeHidden()
  await expect(page.getByTestId("vector-panel")).toBeHidden()
  await page.screenshot({ path: join(CAPTURAS, "vectorizacion-desactivada.png"), fullPage: true })
})

test("calibración: tras grabar una muestra personal de «V», el backend la reconoce", async ({ page, request }) => {
  test.setTimeout(200_000)
  await request.delete("/api/signs/samples/V")
  try {
    await page.goto("/calibracion")
    await page.getByRole("button", { name: "Activar cámara" }).click()
    await page.getByLabel("Letra").selectOption("V")
    // Esperar a que MediaPipe cargue y detecte la mano antes de grabar.
    await expect(page.getByText(/1 mano ·/)).toBeVisible({ timeout: 90_000 })
    await page.getByRole("button", { name: /Grabar/ }).click()
    const save = page.getByRole("button", { name: "Guardar «V»" })
    await expect(save).toBeEnabled({ timeout: 30_000 })
    await save.click()
    await expect(page.getByTestId("sample-list")).toContainText("V", { timeout: 10_000 })
    await page.addStyleTag({ content: ".app-header{position:relative !important}" })
    await page.screenshot({ path: join(CAPTURAS, "calibracion-mano-real.png"), fullPage: true })

    await page.goto("/")
    await page.getByRole("button", { name: "Activar cámara" }).click()
    await expect(page.getByTestId("live-letter")).toHaveText(/^[UV]$/, { timeout: 60_000 })
    const classify = page.waitForResponse((r) => r.url().includes("/api/signs/classify"))
    await page.getByRole("button", { name: "Capturar letra" }).click()
    const res = await classify
    expect(res.status()).toBe(200)
    expect((await res.json()).label).toBe("V")
    await expect(page.getByTestId("recognition-result")).toContainText("V")
    await page.addStyleTag({ content: ".app-header{position:relative !important}" })
    await page.screenshot({ path: join(CAPTURAS, "reconocimiento-mano-real.png"), fullPage: true })
    await page.getByRole("button", { name: "Aceptar" }).click()
    await expect(page.getByTestId("composer-tokens")).toContainText("V")
  } finally {
    await request.delete("/api/signs/samples/V")
  }
})

test("voz → texto → señas con los modelos reales (TTS → STT → avatar)", async ({ page, request }) => {
  test.setTimeout(180_000)
  // Generar audio real con el TTS del backend y transcribirlo con Whisper.
  const wav = await request.post("/api/speech/synthesize", { data: { text: "Hola, me llamo Ana. Gracias." }, timeout: 120_000 })
  expect(wav.status()).toBe(200)
  expect(wav.headers()["content-type"]).toContain("audio/wav")
  const stt = await request.post("/api/speech/transcribe", {
    multipart: { audio: { name: "voz.wav", mimeType: "audio/wav", buffer: await wav.body() } },
    timeout: 120_000,
  })
  expect(stt.status()).toBe(200)
  const { text } = (await stt.json()) as { text: string }
  // El MMS-TTS no es determinista: se exige solapamiento parcial, no transcripción exacta.
  const heard = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
  expect(["hola", "llamo", "ana", "gracias"].filter((w) => heard.includes(w)).length).toBeGreaterThanOrEqual(2)

  await page.goto("/")
  await page.getByRole("tab", { name: /Persona oyente/ }).click()
  await page.getByLabel("Mensaje en español").fill(text)
  await page.getByRole("button", { name: "Traducir a señas" }).click()
  await expect(page.getByRole("list", { name: "Secuencia de señas" })).not.toBeEmpty()
  await page.waitForTimeout(700)
  await page.addStyleTag({ content: ".app-header{position:relative !important}" })
  await page.locator(".avatar-player").screenshot({ path: join(CAPTURAS, "avatar-voz-real.png") })
})
