import { describe, expect, it } from "vitest"
import { normalizeText, translateLocally } from "./localTranslate"

describe("translateLocally", () => {
  it("usa frases de varias palabras del léxico y deletrea lo demás", () => {
    const tokens = translateLocally("¡Buenos días! Me llamo Ana")
    expect(tokens).toEqual([
      { type: "sign", word: "buenos días", gloss: "BUENOS-DIAS" },
      { type: "sign", word: "me", gloss: "YO" },
      { type: "sign", word: "llamo", gloss: "NOMBRE" },
      { type: "fingerspell", word: "ana", letters: ["A", "N", "A"] },
    ])
  })
  it("normaliza acentos y ñ como el léxico", () => {
    expect(normalizeText("Mañana, ¿BAÑO?")).toBe("manana bano")
    expect(translateLocally("mañana")[0]).toMatchObject({ type: "sign", gloss: "MAÑANA" })
  })
  it("omite la cópula como el backend (¿cómo estás? → COMO)", () => {
    expect(translateLocally("Buenos días, ¿cómo estás?").map((t) => (t.type === "sign" ? t.gloss : t.word))).toEqual([
      "BUENOS-DIAS",
      "COMO",
    ])
  })
  it("texto vacío produce cero tokens", () => {
    expect(translateLocally("  ¿? ")).toEqual([])
  })
})
