import { spellWord } from "../alphabet"
import type { SignToken, TextToSignsResponse } from "../contracts"
import { LEXICON } from "../lexicon"
import { irregularLemmas, lemmaCandidates, lookupLemma, MIN_LEMMATIZABLE_LENGTH } from "./lemmatize"
import { lexiconKey, numberToSpanish, questionInitialFlags, stripAccents, tokenize } from "./spanish"

/** Frases más largas que se buscan en el léxico (en palabras). */
export const MAX_PHRASE_WORDS = 3

/** Índice clave normalizada (sin tildes, ñ→n) → glosa. */
const LEXICON_INDEX: ReadonlyMap<string, string> = (() => {
  const index = new Map<string, string>()
  for (const sign of LEXICON) for (const w of sign.words) if (!index.has(lexiconKey(w))) index.set(lexiconKey(w), sign.gloss)
  return index
})()

/**
 * Palabras funcionales que la LSP normalmente omite (artículos, preposiciones, cópulas,
 * conjunciones, clíticos). Se comparan sin tildes. Las frases del léxico ("por favor",
 * "de nada", "lo siento") se detectan ANTES de descartar estas palabras.
 */
export const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  // auxiliares cortos de haber (las formas largas las descarta el lematizador)
  "he",
  "ha",
  // artículos y contracciones
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "lo",
  "del",
  "al",
  // preposiciones
  "a",
  "de",
  "en",
  "con",
  "para",
  "por",
  // conjunciones
  "y",
  "e",
  "o",
  "u",
  "ni",
  // cópulas (ser/estar)
  "es",
  "son",
  "era",
  "fue",
  "ser",
  "soy",
  "eres",
  "somos",
  "estar",
  "esta",
  "estas",
  "estoy",
  "estan",
  "estamos",
  // clíticos y posesivos átonos
  "se",
  "le",
  "les",
  "su",
  "sus",
])

/**
 * Palabras cuyo significado depende de la tilde. Con tilde son seña de contenido; sin tilde
 * son palabras funcionales (artículo "el", reflexivo "se", conjunción "que"…).
 */
const ACCENTED_SIGNS: ReadonlyMap<string, string> = new Map([
  ["él", "EL-ELLA"],
  ["sé", "SABER"],
  // En Perú «papa» (sin tilde) es el tubérculo; «papá» es el padre.
  ["papá", "PADRE"],
  ["papás", "PADRE"],
  ["té", "TE"],
  ["bebé", "BEBE"],
  ["bebés", "BEBE"],
])

/**
 * Interrogativos escritos sin tilde: solo se interpretan como pregunta al inicio de una
 * pregunta ("¿como te llamas?"). En otra posición: "como" → verbo comer ("yo como"),
 * el resto (que, donde, cuando, cual) son conjunciones/relativos y se omiten.
 */
const UNACCENTED_INTERROGATIVES: ReadonlyMap<string, string | null> = new Map([
  ["que", null],
  ["cual", null],
  ["como", "COMER"],
  ["donde", null],
  ["cuando", null],
])

/** Lemas auxiliares/copulativos: sus formas conjugadas se omiten como "es", "está" (estaba, he, había). */
const AUXILIARY_LEMMAS: ReadonlySet<string> = new Set(["ser", "estar", "haber"])

/** Un lema solo cuenta si es seña de contenido (nunca una palabra funcional ni un interrogativo ambiguo). */
const isContentKey = (key: string): boolean => LEXICON_INDEX.has(key) && !FUNCTION_WORDS.has(key) && !UNACCENTED_INTERROGATIVES.has(key)

/** Glosa de la forma base de `key` (ayúdame → AYUDA, dijeron → DECIR); `undefined` si no hay. */
/** Formas verbales irregulares de 2 letras: demasiado cortas para el lematizador general. */
const SHORT_VERB_FORMS: ReadonlyMap<string, string> = new Map([
  ["va", "ir"],
  ["ve", "ir"],
  ["vi", "ver"],
  ["da", "dar"],
  ["di", "dar"],
  ["oi", "oir"],
])

const lemmaGloss = (key: string): string | undefined => {
  const short = SHORT_VERB_FORMS.get(key)
  if (short) return isContentKey(short) ? LEXICON_INDEX.get(short) : undefined
  if (key.length < MIN_LEMMATIZABLE_LENGTH) return undefined
  const lemma = lookupLemma(key, isContentKey)
  return lemma === undefined ? undefined : LEXICON_INDEX.get(lemma)
}

/** Frase del léxico cuya primera palabra está conjugada ("echo de menos" → "echar de menos"). */
const lemmaPhraseGloss = (keys: readonly string[]): string | undefined => {
  const [first, ...rest] = keys
  if (!first || first.length < MIN_LEMMATIZABLE_LENGTH || FUNCTION_WORDS.has(first)) return undefined
  for (const lemma of lemmaCandidates(first).slice(1)) {
    const gloss = LEXICON_INDEX.get([lemma, ...rest].join(" "))
    if (gloss) return gloss
  }
  return undefined
}

const fingerspell = (word: string): SignToken[] => {
  const letters = spellWord(word)
  return letters.length ? [{ type: "fingerspell", word, letters }] : []
}

/**
 * Números: la LSP tiene señas numéricas propias que el avatar aún no implementa. Se escriben
 * en palabras y se deletrean ("3" → T-R-E-S); fuera de 0..999 999 se omiten.
 */
const numberTokens = (digits: string): SignToken[] => {
  const words = numberToSpanish(Number(digits))
  if (words === null) return []
  return words
    .split(" ")
    .filter((w) => w !== "y")
    .flatMap(fingerspell)
}

/** Traduce texto en español a una secuencia de señas (glosas LSP + deletreo). */
export const textToSigns = (text: string): TextToSignsResponse => {
  const raw = tokenize(text)
  const questionInitial = questionInitialFlags(raw)
  const words = raw.flatMap((t, i) =>
    t.kind === "word" ? [{ original: t.text, key: lexiconKey(t.text), question: questionInitial[i] ?? false }] : [],
  )

  const tokens: SignToken[] = []
  let i = 0
  while (i < words.length) {
    // 1) Frases multipalabra, de la más larga a la más corta.
    //    Primero coincidencia exacta; luego con la primera palabra lematizada.
    let matched = false
    for (const lemmatized of [false, true]) {
      for (let n = Math.min(MAX_PHRASE_WORDS, words.length - i); n >= 2 && !matched; n--) {
        const slice = words.slice(i, i + n)
        const keys = slice.map((w) => w.key)
        const gloss = lemmatized ? lemmaPhraseGloss(keys) : LEXICON_INDEX.get(keys.join(" "))
        if (gloss) {
          tokens.push({ type: "sign", word: slice.map((w) => w.original).join(" "), gloss })
          i += n
          matched = true
        }
      }
      if (matched) break
    }
    if (matched) continue

    const w = words[i]
    if (!w) break
    i++
    // 2) Palabras con tilde distintiva (antes de quitar tildes).
    const accented = ACCENTED_SIGNS.get(w.original)
    if (accented) {
      tokens.push({ type: "sign", word: w.original, gloss: accented })
      continue
    }
    // 3) Números.
    if (/^\d+$/.test(w.key)) {
      tokens.push(...numberTokens(w.key))
      continue
    }
    // 4) Interrogativos sin tilde.
    if (UNACCENTED_INTERROGATIVES.has(w.original)) {
      const gloss = w.question ? LEXICON_INDEX.get(w.key) : UNACCENTED_INTERROGATIVES.get(w.original)
      if (gloss) tokens.push({ type: "sign", word: w.original, gloss })
      continue
    }
    // 5) Palabras funcionales omitidas.
    if (FUNCTION_WORDS.has(w.key)) continue
    // 6) Seña del léxico: forma exacta y, si no, su forma base (lema).
    const gloss = LEXICON_INDEX.get(w.key) ?? lemmaGloss(w.key)
    if (gloss) {
      tokens.push({ type: "sign", word: w.original, gloss })
      continue
    }
    // 7) Formas de ser/estar/haber sin seña propia (estaba, fuimos, había) se omiten como las cópulas.
    if (w.key.length >= MIN_LEMMATIZABLE_LENGTH && AUXILIARY_LEMMAS.has(irregularLemmas(w.key)[0] ?? "")) continue
    // 8) Deletreo de la palabra original (conserva la Ñ).
    tokens.push(...fingerspell(w.original))
  }

  return {
    text,
    normalized: raw.flatMap((t) => (t.kind === "word" ? [stripAccents(t.text)] : [])).join(" "),
    tokens,
  }
}
