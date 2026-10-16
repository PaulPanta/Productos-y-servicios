import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vitest"
import { createFrameStore } from "./frameStore"
import { HAND_MODEL_URL, MEDIAPIPE_VERSION, POSE_MODEL_URL, WASM_BASE_URL } from "./mediapipe"
import { toCaptureFrame } from "./toCaptureFrame"

describe("mediapipe", () => {
  it("la URL del wasm coincide con la versión instalada del paquete", () => {
    const pkgPath = join(process.cwd(), "node_modules/@mediapipe/tasks-vision/package.json")
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version: string }
    expect(MEDIAPIPE_VERSION).toBe(pkg.version)
    expect(WASM_BASE_URL).toContain(`@mediapipe/tasks-vision@${pkg.version}/wasm`)
    expect(HAND_MODEL_URL).toMatch(/^https:\/\/storage\.googleapis\.com\/mediapipe-models\/.+hand_landmarker\.task$/)
    expect(POSE_MODEL_URL).toMatch(/pose_landmarker_lite\.task$/)
  })
})

describe("toCaptureFrame", () => {
  const lm = Array.from({ length: 33 }, (_, i) => ({ x: i / 100, y: 0.123456, z: -0.5, visibility: 1 }))
  it("convierte manos y anclas de pose (0, 11, 12)", () => {
    const f = toCaptureFrame(
      123.7,
      { landmarks: [lm.slice(0, 21)], handedness: [[{ categoryName: "Left", score: 0.98765 }]] },
      { landmarks: [lm] },
    )
    expect(f.t).toBe(124)
    expect(f.hands[0]?.handedness).toBe("Left")
    expect(f.hands[0]?.landmarks).toHaveLength(21)
    expect(f.hands[0]?.landmarks[0]?.y).toBe(0.1235)
    expect(f.anchors?.leftShoulder.x).toBe(0.11)
    expect(f.anchors?.rightShoulder.x).toBe(0.12)
  })
  it("sin pose no incluye anclas", () => {
    const f = toCaptureFrame(0, { landmarks: [], handedness: [] })
    expect(f.anchors).toBeUndefined()
    expect(f.hands).toEqual([])
  })
})

describe("frameStore", () => {
  it("notifica a los suscriptores y permite desuscribirse", () => {
    const store = createFrameStore()
    const l = vi.fn()
    const off = store.subscribe(l)
    store.set({ t: 1, hands: [] })
    expect(l).toHaveBeenCalledTimes(1)
    expect(store.get()?.t).toBe(1)
    off()
    store.set(null)
    expect(l).toHaveBeenCalledTimes(1)
  })
})
