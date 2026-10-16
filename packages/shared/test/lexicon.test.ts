import { describe, expect, test } from "bun:test"
import { ALL_SHAPES, LEXICON, lexiconKey } from "../src"

const LOCATIONS = new Set(["forehead", "eyes", "mouth", "chin", "cheek", "chest", "shoulder", "neutral", "waist"])
const MOTIONS = new Set(["none", "wave", "tap", "circle", "forward", "toward", "down", "up", "side", "shake", "arc"])

describe("léxico", () => {
  test("las glosas son únicas y en MAYÚSCULAS con guiones", () => {
    const seen = new Set<string>()
    for (const s of LEXICON) {
      expect(s.gloss).toMatch(/^[A-ZÑ0-9]+(-[A-ZÑ0-9]+)*$/)
      expect(seen.has(s.gloss), `glosa duplicada ${s.gloss}`).toBe(false)
      seen.add(s.gloss)
    }
  })

  test("cada forma en español apunta a una sola glosa", () => {
    const owner = new Map<string, string>()
    const dups: string[] = []
    for (const s of LEXICON)
      for (const w of s.words) {
        const k = lexiconKey(w)
        const prev = owner.get(k)
        if (prev && prev !== s.gloss) dups.push(`${k}: ${prev} / ${s.gloss}`)
        owner.set(k, s.gloss)
      }
    expect(dups).toEqual([])
  })

  test("las formas ya están normalizadas (minúsculas, sin tildes, ñ→n, máx. 3 palabras)", () => {
    for (const s of LEXICON) {
      expect(s.words.length).toBeGreaterThan(0)
      for (const w of s.words) {
        expect(w, `${s.gloss}: «${w}»`).toBe(lexiconKey(w))
        expect(w.split(" ").length).toBeLessThanOrEqual(3)
      }
    }
  })

  test("parámetros formacionales válidos", () => {
    for (const s of LEXICON)
      for (const h of [s.dominant, s.weak]) {
        if (!h) continue
        expect(ALL_SHAPES[h.shape], `${s.gloss}: forma ${h.shape}`).toBeDefined()
        expect(LOCATIONS.has(h.location), `${s.gloss}: ubicación ${h.location}`).toBe(true)
        expect(MOTIONS.has(h.motion), `${s.gloss}: movimiento ${h.motion}`).toBe(true)
        expect(s.durationMs).toBeGreaterThanOrEqual(500)
        expect(s.durationMs).toBeLessThanOrEqual(1600)
      }
  })
})
