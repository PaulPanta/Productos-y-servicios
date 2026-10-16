import { ALPHABET, LEXICON, type LexiconEntry, type SignCategory, type SignLocation, type SignMotion } from "@senas/shared"
import type { AlphabetEntry } from "../../../lib/api"
import { normalizeText } from "../../conversation/utils/localTranslate"

/** Datos locales (paquete compartido) usados si el servidor no responde. */
export const LOCAL_LEXICON: readonly LexiconEntry[] = LEXICON.map((s) => ({
  gloss: s.gloss,
  words: s.words,
  category: s.category,
  description: s.description,
  location: s.dominant.location,
  motion: s.dominant.motion,
  twoHanded: !!s.weak,
}))

export const LOCAL_ALPHABET: readonly AlphabetEntry[] = ALPHABET.map((l) => ({ letter: l.letter, motion: l.motion }))

export const CATEGORY_LABEL: Record<SignCategory, string> = {
  saludo: "Saludos",
  cortesia: "Cortesía",
  pronombre: "Pronombres",
  pregunta: "Preguntas",
  respuesta: "Respuestas",
  verbo: "Verbos",
  sustantivo: "Sustantivos",
  adjetivo: "Adjetivos",
  tiempo: "Tiempo",
  familia: "Familia",
  persona: "Personas y oficios",
  numero: "Números",
  lugar: "Lugares",
  transporte: "Transporte",
  comida: "Comida y bebida",
  hogar: "Hogar y objetos",
  ropa: "Ropa",
  salud: "Salud",
  cuerpo: "Cuerpo",
  educacion: "Educación",
  trabajo: "Trabajo",
  tecnologia: "Tecnología",
  dinero: "Dinero",
  animal: "Animales",
  naturaleza: "Naturaleza",
  clima: "Clima",
  color: "Colores",
  emocion: "Emociones",
  deporte: "Deporte",
  conector: "Conectores y adverbios",
}

/** Categorías presentes en las entradas, ordenadas alfabéticamente por etiqueta, con su conteo. */
export const categoryCounts = (entries: readonly LexiconEntry[]): { category: SignCategory; label: string; count: number }[] => {
  const counts = new Map<SignCategory, number>()
  for (const e of entries) counts.set(e.category, (counts.get(e.category) ?? 0) + 1)
  return [...counts.entries()]
    .map(([category, count]) => ({ category, label: CATEGORY_LABEL[category] ?? category, count }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"))
}

export const LOCATION_LABEL: Record<SignLocation, string> = {
  forehead: "frente",
  eyes: "ojos",
  mouth: "boca",
  chin: "barbilla",
  cheek: "mejilla",
  chest: "pecho",
  shoulder: "hombro",
  neutral: "espacio neutro",
  waist: "cintura",
}

export const MOTION_LABEL: Record<SignMotion, string> = {
  none: "sin movimiento",
  wave: "ondulación",
  tap: "toque",
  circle: "círculo",
  forward: "hacia adelante",
  toward: "hacia el cuerpo",
  down: "hacia abajo",
  up: "hacia arriba",
  side: "hacia el lado",
  shake: "sacudida",
  arc: "arco",
}

/** Filtra el léxico por texto (glosa, palabras o descripción, sin acentos) y categoría. */
export const filterLexicon = (entries: readonly LexiconEntry[], query: string, category: SignCategory | "all"): LexiconEntry[] => {
  const q = normalizeText(query)
  return entries.filter((e) => {
    if (category !== "all" && e.category !== category) return false
    if (!q) return true
    const haystack = normalizeText([e.gloss.replace(/-/g, " "), ...e.words, e.description].join(" "))
    return haystack.includes(q)
  })
}
