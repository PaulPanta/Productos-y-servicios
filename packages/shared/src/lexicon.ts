import { ADJETIVOS_SIGNS } from "./lexicon/adjetivos"
import { BASE_SIGNS } from "./lexicon/base"
import { COMIDA_SIGNS } from "./lexicon/comida"
import { FAMILIA_SIGNS } from "./lexicon/familia"
import { LUGARES_SIGNS } from "./lexicon/lugares"
import { SALUD_SIGNS } from "./lexicon/salud"
import { TIEMPO_SIGNS } from "./lexicon/tiempo"
import { VERBOS_A_SIGNS } from "./lexicon/verbos-a"
import { VERBOS_M_SIGNS } from "./lexicon/verbos-m"
import type { LexiconSign } from "./lexicon-types"

export * from "./lexicon-types"

/**
 * Léxico completo: concatenación de los dominios en `lexicon/`. Cada glosa es única y cada
 * forma en español apunta a una sola glosa (lo verifican los tests).
 */
export const LEXICON: readonly LexiconSign[] = [
  ...BASE_SIGNS,
  ...FAMILIA_SIGNS,
  ...VERBOS_A_SIGNS,
  ...VERBOS_M_SIGNS,
  ...ADJETIVOS_SIGNS,
  ...TIEMPO_SIGNS,
  ...LUGARES_SIGNS,
  ...COMIDA_SIGNS,
  ...SALUD_SIGNS,
]

const BY_GLOSS = new Map(LEXICON.map((s) => [s.gloss, s]))
export const getSign = (gloss: string): LexiconSign | undefined => BY_GLOSS.get(gloss)
