import type { SignsToTextRequest, SignsToTextResponse } from "../contracts"
import { getSign } from "../lexicon"

/** Representación en español (con tildes) de las glosas cuya primera forma del léxico no las lleva. */
export const GLOSS_RENDERING: Readonly<Record<string, string>> = {
  ADIOS: "adiós",
  "BUENOS-DIAS": "buenos días",
  "BUENAS-NOCHES": "buenas noches",
  "POR-FAVOR": "por favor",
  PERDON: "perdón",
  "DE-NADA": "de nada",
  TU: "tú",
  "EL-ELLA": "él/ella",
  SI: "sí",
  COMO: "cómo",
  QUE: "qué",
  DONDE: "dónde",
  CUANDO: "cuándo",
  MAÑANA: "mañana",
  BAÑO: "baño",
  DOCTOR: "doctor",
}

export const INTERROGATIVE_GLOSSES: ReadonlySet<string> = new Set(["QUE", "COMO", "DONDE", "CUANDO"])

const renderGloss = (gloss: string): string =>
  GLOSS_RENDERING[gloss] ?? getSign(gloss)?.words[0] ?? gloss.toLowerCase().replace(/[-_]+/g, " ")

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/**
 * Compone una oración a partir de letras y glosas: las letras consecutivas forman una
 * palabra, las glosas se vuelven palabras en español y se añade la puntuación final.
 */
export const signsToText = ({ tokens }: SignsToTextRequest): SignsToTextResponse => {
  const words: string[] = []
  let spelling = ""
  let question = false
  const flush = () => {
    if (spelling) words.push(spelling)
    spelling = ""
  }
  for (const token of tokens) {
    const label = token.label.trim()
    if (!label) continue
    if (token.kind === "letter") {
      spelling += label.toLowerCase()
      continue
    }
    flush()
    const gloss = label.toUpperCase()
    if (INTERROGATIVE_GLOSSES.has(gloss)) question = true
    words.push(renderGloss(gloss))
  }
  flush()
  if (words.length === 0) return { text: "" }
  const sentence = capitalize(words.join(" "))
  return { text: question ? `¿${sentence}?` : `${sentence}.` }
}
