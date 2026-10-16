import { describe, expect, test } from "bun:test"
import { classify, extractFeatures, letterTemplates, shapeTemplates, type Vec3 } from "../src"
import fixtures from "./fixtures/real-hands.json"

/** Regresión con landmarks REALES de MediaPipe (no sintéticos). */
const feats = (h: { landmarks: Vec3[] }) => extractFeatures(h.landmarks)

describe("manos reales (MediaPipe)", () => {
  test("V real se reconoce como la letra V", () => {
    expect(classify(feats(fixtures.victory), letterTemplates()).label).toBe("V")
  })
  test("índice arriba coincide con la forma POINT/Z", () => {
    expect(["POINT", "Z"]).toContain(classify(feats(fixtures.pointing_up), shapeTemplates()).label)
  })
  test("pulgar arriba coincide con THUMB_UP", () => {
    expect(classify(feats(fixtures.thumb_up), shapeTemplates()).label).toBe("THUMB_UP")
  })
  test("una pose arbitraria se rechaza como desconocida", () => {
    expect(classify(feats(fixtures.random_pose), letterTemplates()).label).toBeNull()
  })
})
