import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page } from "@playwright/test"

export const CAPTURAS = join(dirname(fileURLToPath(import.meta.url)), "../../../docs/capturas")

export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 834, height: 1112 },
  mobile: { width: 390, height: 844 },
} as const

/** Afirma que no hay desplazamiento horizontal. */
export const expectNoHorizontalOverflow = async (page: Page) => {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth, `scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`).toBeLessThanOrEqual(innerWidth)
}

/** Captura de página completa (la cabecera fija se vuelve estática para no repetirse). */
export const fullShot = async (page: Page, name: string) => {
  await page.addStyleTag({ content: ".app-header{position:relative !important}" })
  await page.screenshot({ path: join(CAPTURAS, name), fullPage: true, animations: "disabled" })
}
