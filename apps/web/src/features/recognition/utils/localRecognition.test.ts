import type { CaptureFrame } from "@senas/shared"
import { describe, expect, it } from "vitest"
import { recognizeSegmentLocally, sanitizeFrames } from "./localRecognition"
import { letraLFrames, universidadFrames } from "./testFrames"

describe("recognizeSegmentLocally", () => {
  it("reconoce una palabra con movimiento y no solo letras (UNIVERSIDAD: U en la frente, en círculo)", () => {
    const r = recognizeSegmentLocally(universidadFrames())
    expect(r?.best).toMatchObject({ kind: "word", label: "UNIVERSIDAD" })
  })

  it("sigue reconociendo una letra estática", () => {
    const r = recognizeSegmentLocally(letraLFrames())
    expect(r?.best).toMatchObject({ kind: "letter", label: "L" })
  })

  it("devuelve null si el segmento no tiene manos válidas", () => {
    expect(recognizeSegmentLocally([])).toBeNull()
    expect(recognizeSegmentLocally([{ t: 0, hands: [] }])).toBeNull()
    expect(recognizeSegmentLocally([{ t: 0, hands: [{ handedness: "Right", landmarks: [{ x: 0, y: 0, z: 0 }] }] }])).toBeNull()
  })
})

describe("sanitizeFrames", () => {
  it("elimina manos inválidas y frames vacíos", () => {
    const good = letraLFrames().slice(0, 2)
    const bad: CaptureFrame = { t: 99, hands: [{ handedness: "Left", landmarks: [{ x: Number.NaN, y: 0, z: 0 }] }] }
    expect(sanitizeFrames([...good, bad])).toHaveLength(2)
  })
})
