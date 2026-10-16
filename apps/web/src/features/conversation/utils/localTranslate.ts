import { type SignToken, textToSigns } from "@senas/shared"

/** Normaliza texto en español: minúsculas, sin acentos (ñ → n, como el léxico), sin puntuación. */
export const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

/**
 * Traducción local de respaldo texto → señas (cuando el servidor no responde). Usa el mismo
 * traductor que el backend (`@senas/shared`), así ambos caminos dan el mismo resultado.
 */
export const translateLocally = (text: string): SignToken[] => [...textToSigns(text).tokens]
