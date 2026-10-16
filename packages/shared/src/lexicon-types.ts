import type { HandRotation } from "./handshapes"

/**
 * Léxico de señas de palabra (glosas) en LSP (Lengua de Señas Peruana), descritas por parámetros formacionales:
 * configuración manual, ubicación, orientación y movimiento. Es un subconjunto inicial y
 * aproximado; está pensado para ampliarse y validarse con la comunidad sorda.
 */

export type SignLocation = "forehead" | "eyes" | "mouth" | "chin" | "cheek" | "chest" | "shoulder" | "neutral" | "waist"

export type SignMotion = "none" | "wave" | "tap" | "circle" | "forward" | "toward" | "down" | "up" | "side" | "shake" | "arc"

export type SignCategory =
  | "saludo"
  | "cortesia"
  | "pronombre"
  | "pregunta"
  | "respuesta"
  | "verbo"
  | "sustantivo"
  | "adjetivo"
  | "tiempo"
  | "familia"
  | "persona"
  | "numero"
  | "lugar"
  | "transporte"
  | "comida"
  | "hogar"
  | "ropa"
  | "salud"
  | "cuerpo"
  | "educacion"
  | "trabajo"
  | "tecnologia"
  | "dinero"
  | "animal"
  | "naturaleza"
  | "clima"
  | "color"
  | "emocion"
  | "deporte"
  | "conector"

export interface HandTrack {
  /** Id de configuración manual (ver ALL_SHAPES). */
  readonly shape: string
  readonly location: SignLocation
  readonly motion: SignMotion
  readonly rotation?: HandRotation
}

export interface LexiconSign {
  readonly gloss: string
  /** Formas en español (minúsculas, sin acentos) que se traducen a esta seña. */
  readonly words: readonly string[]
  readonly category: SignCategory
  readonly description: string
  readonly dominant: HandTrack
  readonly weak?: HandTrack
  readonly durationMs: number
}

/** Helper de tipado para declarar señas. */
export const sign = (s: LexiconSign): LexiconSign => s
