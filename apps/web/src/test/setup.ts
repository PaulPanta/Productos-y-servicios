import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "vitest"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  try {
    localStorage.clear()
  } catch {
    // sin almacenamiento
  }
})

// jsdom no implementa canvas ni medios: stubs silenciosos.
HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"]
HTMLMediaElement.prototype.play = function play() {
  return Promise.resolve()
}
HTMLMediaElement.prototype.pause = function pause() {}
if (!URL.createObjectURL) {
  URL.createObjectURL = () => "blob:mock"
  URL.revokeObjectURL = () => {}
}
