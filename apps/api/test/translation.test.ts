import { describe, expect, test } from "bun:test"
import {
  lexiconKey,
  numberToSpanish,
  questionInitialFlags,
  type SignToken,
  signsToText,
  stripAccents,
  textToSigns,
  tokenize,
} from "@senas/shared"
import { Effect, Exit } from "effect"
import { TranslationService } from "../src/modules/translation"

const glosses = (text: string) => textToSigns(text).tokens.map((t: SignToken) => (t.type === "sign" ? t.gloss : `#${t.letters.join("")}`))

describe("normalización del español", () => {
  test("quita tildes y diéresis pero conserva la ñ", () => {
    expect(stripAccents("Mañana PINGÜINO Canción Él")).toBe("mañana pinguino cancion el")
    expect(stripAccents("AÑO")).toBe("año")
  })

  test("conserva la ñ aunque venga descompuesta (NFD)", () => {
    expect(stripAccents("mañana")).toBe("mañana")
  })

  test("la clave del léxico convierte ñ → n", () => {
    expect(lexiconKey("Mañana")).toBe("manana")
    expect(lexiconKey("baño")).toBe("bano")
  })

  test("tokeniza palabras y signos relevantes", () => {
    expect(tokenize("¡Hola!, ¿qué tal?")).toEqual([
      { kind: "punct", text: "¡" },
      { kind: "word", text: "hola" },
      { kind: "punct", text: "!" },
      { kind: "punct", text: "," },
      { kind: "punct", text: "¿" },
      { kind: "word", text: "qué" },
      { kind: "word", text: "tal" },
      { kind: "punct", text: "?" },
    ])
  })

  test("detecta la palabra inicial de una pregunta (con y sin ¿)", () => {
    const toks = tokenize("Hola, ¿como estas? yo como. donde vives?")
    const flags = questionInitialFlags(toks)
    const marked = toks.filter((_, i) => flags[i]).map((t) => t.text)
    expect(marked).toEqual(["como", "donde"])
  })

  test("números a palabras", () => {
    expect(numberToSpanish(0)).toBe("cero")
    expect(numberToSpanish(16)).toBe("dieciséis")
    expect(numberToSpanish(23)).toBe("veintitrés")
    expect(numberToSpanish(45)).toBe("cuarenta y cinco")
    expect(numberToSpanish(100)).toBe("cien")
    expect(numberToSpanish(101)).toBe("ciento uno")
    expect(numberToSpanish(1000)).toBe("mil")
    expect(numberToSpanish(2024)).toBe("dos mil veinticuatro")
    expect(numberToSpanish(21000)).toBe("veintiún mil")
    expect(numberToSpanish(1_000_000)).toBeNull()
  })
})

describe("texto → señas", () => {
  test("ejemplo completo con deletreo de nombre propio", () => {
    const r = textToSigns("Hola, ¿cómo estás? Me llamo Ronaldo")
    expect(r.normalized).toBe("hola como estas me llamo ronaldo")
    expect(r.tokens).toEqual([
      { type: "sign", word: "hola", gloss: "HOLA" },
      { type: "sign", word: "cómo", gloss: "COMO" },
      { type: "sign", word: "me", gloss: "YO" },
      { type: "sign", word: "llamo", gloss: "NOMBRE" },
      { type: "fingerspell", word: "ronaldo", letters: ["R", "O", "N", "A", "L", "D", "O"] },
    ])
  })

  test("frases multipalabra con coincidencia más larga", () => {
    expect(glosses("Buenos días")).toEqual(["BUENOS-DIAS"])
    expect(glosses("buenas noches")).toEqual(["BUENAS-NOCHES"])
    expect(glosses("Gracias, de nada")).toEqual(["GRACIAS", "DE-NADA"])
    expect(glosses("Te quiero")).toEqual(["AMOR"])
    expect(glosses("¿Qué tal?")).toEqual(["COMO"])
    expect(glosses("nos vemos")).toEqual(["ADIOS"])
    expect(textToSigns("buenos días").tokens[0]).toEqual({ type: "sign", word: "buenos días", gloss: "BUENOS-DIAS" })
  })

  test('"por favor" y "lo siento" no se pierden aunque "por" y "lo" se omitan', () => {
    expect(glosses("Agua por favor")).toEqual(["AGUA", "POR-FAVOR"])
    expect(glosses("lo siento")).toEqual(["PERDON"])
    expect(glosses("voy por agua")).toEqual(["IR", "AGUA"])
  })

  test("ñ: coincide con el léxico y se conserva al deletrear", () => {
    expect(glosses("Mañana")).toEqual(["MAÑANA"])
    expect(glosses("¿Dónde está el baño?")).toEqual(["DONDE", "BAÑO"])
    const r = textToSigns("Ñuño niño")
    expect(r.normalized).toBe("ñuño niño")
    expect(r.tokens).toEqual([
      { type: "fingerspell", word: "ñuño", letters: ["Ñ", "U", "Ñ", "O"] },
      { type: "sign", word: "niño", gloss: "NIÑO" },
    ])
  })

  test("deletreo con dígrafos y tildes", () => {
    const r = textToSigns("Guillermo Iturralde")
    expect(r.tokens).toEqual([
      { type: "fingerspell", word: "guillermo", letters: ["G", "U", "I", "LL", "E", "R", "M", "O"] },
      { type: "fingerspell", word: "iturralde", letters: ["I", "T", "U", "RR", "A", "L", "D", "E"] },
    ])
    // Las conjugaciones y formas derivadas se lematizan: «corre» → CORRER, «rápido» → RAPIDO.
    expect(glosses("corre rápido")).toEqual(["CORRER", "RAPIDO"])
  })

  test('"él" (pronombre) se traduce; "el" (artículo) se omite', () => {
    expect(glosses("Él es mi amigo")).toEqual(["EL-ELLA", "YO", "AMIGO"])
    expect(glosses("el amigo")).toEqual(["AMIGO"])
    expect(glosses("Él es el doctor")).toEqual(["EL-ELLA", "DOCTOR"])
    expect(glosses("ella")).toEqual(["EL-ELLA"])
  })

  test("se omiten artículos, preposiciones, cópulas y conjunciones", () => {
    expect(glosses("La casa de la familia y los amigos")).toEqual(["CASA", "FAMILIA", "AMIGO"])
    expect(glosses("Yo estoy en la escuela con un amigo")).toEqual(["YO", "ESCUELA", "AMIGO"])
    expect(glosses("Ella es feliz")).toEqual(["EL-ELLA", "FELIZ"])
    expect(glosses("Se llama Ana")).toEqual(["NOMBRE", "#ANA"])
  })

  test('"sé" (saber) frente a "se" (reflexivo)', () => {
    expect(glosses("No sé")).toEqual(["NO", "SABER"])
    expect(glosses("se va")).toEqual(["IR"])
  })

  test("interrogativos sin tilde según el contexto", () => {
    expect(glosses("¿como estas?")).toEqual(["COMO"])
    expect(glosses("como estas?")).toEqual(["COMO"])
    expect(glosses("Yo como tacos")).toEqual(["YO", "COMER", "#TACOS"])
    expect(glosses("Quiero que comas")).toEqual(["QUERER", "COMER"])
    expect(glosses("¿Qué quieres?")).toEqual(["QUE", "QUERER"])
    expect(glosses("¿Cuándo?")).toEqual(["CUANDO"])
  })

  test("números: se escriben en palabras y se deletrean", () => {
    const r = textToSigns("Tengo 23 años")
    expect(r.tokens.map((t) => t.word)).toEqual(["tengo", "veintitrés", "años"])
    expect(r.tokens[1]).toEqual({ type: "fingerspell", word: "veintitrés", letters: [..."VEINTITRES"] })
    expect(glosses("45")).toEqual(["#CUARENTA", "#CINCO"])
    expect(glosses("12345678")).toEqual([])
  })

  test("texto vacío o solo puntuación", () => {
    expect(textToSigns("").tokens).toEqual([])
    expect(textToSigns("¿¡...!?").tokens).toEqual([])
  })

  test("conserva el texto original", () => {
    expect(textToSigns("¡Hola!").text).toBe("¡Hola!")
  })
})

describe("señas → texto", () => {
  test("une letras consecutivas en una palabra", () => {
    expect(signsToText({ tokens: [..."ANA"].map((label) => ({ kind: "letter" as const, label })) }).text).toBe("Ana.")
  })

  test("glosas con tildes y frases", () => {
    const t = (labels: string[]) => signsToText({ tokens: labels.map((label) => ({ kind: "word" as const, label })) }).text
    expect(t(["HOLA", "BUENOS-DIAS"])).toBe("Hola buenos días.")
    expect(t(["ADIOS"])).toBe("Adiós.")
    expect(t(["SI", "GRACIAS"])).toBe("Sí gracias.")
    expect(t(["MAÑANA", "BAÑO"])).toBe("Mañana baño.")
    expect(t(["EL-ELLA", "FELIZ"])).toBe("Él/ella feliz.")
    expect(t(["PERDON"])).toBe("Perdón.")
  })

  test("interrogativos → ¿…?", () => {
    const r = signsToText({
      tokens: [
        { kind: "word", label: "TU" },
        { kind: "word", label: "NOMBRE" },
        { kind: "word", label: "QUE" },
      ],
    })
    expect(r.text).toBe("¿Tú nombre qué?")
    expect(
      signsToText({
        tokens: [
          { kind: "word", label: "DONDE" },
          { kind: "word", label: "BAÑO" },
        ],
      }).text,
    ).toBe("¿Dónde baño?")
  })

  test("mezcla de letras y glosas", () => {
    const r = signsToText({
      tokens: [
        { kind: "word", label: "YO" },
        { kind: "word", label: "NOMBRE" },
        { kind: "letter", label: "R" },
        { kind: "letter", label: "O" },
        { kind: "letter", label: "N" },
        { kind: "letter", label: "Ñ" },
        { kind: "letter", label: "A" },
        { kind: "word", label: "GRACIAS" },
      ],
    })
    expect(r.text).toBe("Yo nombre ronña gracias.")
  })

  test("glosas desconocidas (muestras de usuario) y lista vacía", () => {
    expect(signsToText({ tokens: [{ kind: "word", label: "MI-PERRO" }] }).text).toBe("Mi perro.")
    expect(signsToText({ tokens: [] }).text).toBe("")
  })
})

describe("TranslationService", () => {
  const run = <A, E>(eff: Effect.Effect<A, E, TranslationService>) => Effect.runPromiseExit(Effect.provide(eff, TranslationService.Live))

  test("rechaza textos demasiado largos", async () => {
    const exit = await run(Effect.flatMap(TranslationService, (s) => s.textToSigns("a".repeat(2001))))
    expect(Exit.isFailure(exit)).toBe(true)
  })

  test("traduce mediante el servicio", async () => {
    const exit = await run(Effect.flatMap(TranslationService, (s) => s.textToSigns("gracias")))
    expect(Exit.isSuccess(exit) && exit.value.tokens[0]).toEqual({ type: "sign", word: "gracias", gloss: "GRACIAS" })
  })
})
