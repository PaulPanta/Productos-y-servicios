/** Utilidades de normalización del español para la traducción texto ↔ señas. */

const N_TILDE = "ñ"

/** Minúsculas, NFC y sin tildes/diéresis, conservando la ñ ("Mañana, PINGÜINO" → "mañana, pinguino"). */
export const stripAccents = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/ñ/g, N_TILDE).replace(/[̀-ͯ]/g, "").normalize("NFC")

/** Clave de búsqueda en el léxico: además de quitar tildes, ñ → n (el léxico usa "manana", "bano"). */
export const lexiconKey = (s: string): string => stripAccents(s).replace(/ñ/g, "n")

export type RawToken = { readonly kind: "word"; readonly text: string } | { readonly kind: "punct"; readonly text: string }

const TOKEN_RE = /[\p{L}\p{M}\p{N}]+|[¿?¡!.,;:]/gu

/** Divide el texto en palabras y signos de puntuación relevantes (descarta el resto). */
export const tokenize = (text: string): RawToken[] =>
  [...text.normalize("NFC").matchAll(TOKEN_RE)].map((m) => {
    const t = m[0]
    return /^[¿?¡!.,;:]$/.test(t) ? { kind: "punct", text: t } : { kind: "word", text: t.toLowerCase() }
  })

/**
 * Marca las palabras que abren una pregunta: la primera tras "¿", o la primera de una
 * oración que termina en "?" sin "¿" de apertura (escritura informal).
 */
export const questionInitialFlags = (tokens: readonly RawToken[]): boolean[] => {
  const flags = tokens.map(() => false)
  let sentenceStart = 0
  let sawOpening = false
  let afterOpening = false
  tokens.forEach((tok, i) => {
    if (tok.kind === "punct") {
      if (tok.text === "¿") {
        sawOpening = true
        afterOpening = true
      } else if (tok.text === "?" || tok.text === "." || tok.text === "!" || tok.text === ";") {
        if (tok.text === "?" && !sawOpening) {
          const first = tokens.findIndex((t, j) => j >= sentenceStart && j < i && t.kind === "word")
          if (first >= 0) flags[first] = true
        }
        sentenceStart = i + 1
        sawOpening = false
        afterOpening = false
      }
      return
    }
    if (afterOpening) {
      flags[i] = true
      afterOpening = false
    }
  })
  return flags
}

const UNITS = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
  "veintiuno",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
]
const TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"]
const HUNDREDS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
]

const below100 = (n: number): string =>
  n < 30 ? (UNITS[n] ?? "") : (TENS[Math.floor(n / 10)] ?? "") + (n % 10 ? ` y ${UNITS[n % 10]}` : "")

const below1000 = (n: number): string => {
  if (n === 100) return "cien"
  const h = Math.floor(n / 100)
  const rest = n % 100
  return [h ? (HUNDREDS[h] ?? "") : "", rest || !h ? below100(rest) : ""].filter(Boolean).join(" ")
}

/** Apócope ante "mil": uno → un, veintiuno → veintiún. */
const apocope = (s: string) => s.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un")

export const MAX_SPELLED_NUMBER = 999_999

/** Escribe un entero 0..999 999 en palabras ("2024" → "dos mil veinticuatro"); `null` si está fuera de rango. */
export const numberToSpanish = (n: number): string | null => {
  if (!Number.isInteger(n) || n < 0 || n > MAX_SPELLED_NUMBER) return null
  if (n < 1000) return below1000(n)
  const thousands = Math.floor(n / 1000)
  const rest = n % 1000
  const head = thousands === 1 ? "mil" : `${apocope(below1000(thousands))} mil`
  return rest ? `${head} ${below1000(rest)}` : head
}
