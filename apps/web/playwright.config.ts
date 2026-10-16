import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { defineConfig, devices } from "@playwright/test"

/** REAL_E2E=1 → pruebas con backend real y una mano real como cámara falsa. */
const REAL = process.env.REAL_E2E === "1"
const FAKE_VIDEO = join(import.meta.dirname, "test-results/mano-v.y4m")
if (REAL && !existsSync(FAKE_VIDEO)) {
  mkdirSync(join(import.meta.dirname, "test-results"), { recursive: true })
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-loop",
    "1",
    "-t",
    "3",
    "-i",
    join(import.meta.dirname, "e2e/fixtures/mano-v.jpg"),
    "-vf",
    "scale=-2:420,pad=640:480:(ow-iw)/2:(oh-ih)/2:color=0xE8E4DE,format=yuv420p",
    "-r",
    "15",
    FAKE_VIDEO,
  ])
}

const PORT = 5173
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: !REAL,
  workers: REAL ? 1 : "50%",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "es-PE",
    permissions: ["camera", "microphone"],
  },
  projects: [
    REAL
      ? {
          name: "real",
          testMatch: /real\/.*\.spec\.ts/,
          use: {
            ...devices["Desktop Chrome"],
            launchOptions: {
              args: [
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                `--use-file-for-fake-video-capture=${FAKE_VIDEO}`,
              ],
            },
          },
        }
      : {
          name: "chromium",
          testIgnore: /real\//,
          use: {
            ...devices["Desktop Chrome"],
            launchOptions: {
              // WebGL por software en headless para el avatar 3D.
              args: [
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
              ],
            },
          },
        },
  ],
  webServer: [
    ...(REAL
      ? [{ command: "bun run --cwd ../api start", url: "http://localhost:3001/api/health", reuseExistingServer: true, timeout: 60_000 }]
      : []),
    {
      command: "bun run dev",
      url: baseURL,
      reuseExistingServer: true,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
})
