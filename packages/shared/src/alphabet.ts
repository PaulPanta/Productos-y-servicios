import {
  allFingers,
  BENT_FLAT,
  C_CURVE,
  CURLED,
  EXT,
  type HandShape,
  HOOK,
  O_CURVE,
  THUMB_ACROSS,
  THUMB_ALONGSIDE,
  THUMB_FOLDED,
  THUMB_OUT,
  THUMB_PINCH,
} from "./handshapes"

/**
 * Alfabeto dactilológico de la Lengua de Señas Peruana (LSP) como variante base
 * de Latinoamérica. Las configuraciones son aproximaciones paramétricas pensadas para
 * render del avatar y como plantillas iniciales del clasificador: deben validarse con
 * personas sordas / intérpretes certificados antes de un uso real.
 */

export type LetterMotion = "none" | "j" | "z" | "wave" | "down" | "twist" | "up"

export interface Letter {
  readonly letter: string
  readonly shape: HandShape
  /** Las letras dinámicas requieren movimiento; el clasificador estático no las reconoce. */
  readonly motion: LetterMotion
}

const shape = (id: string, s: Omit<HandShape, "id" | "label">): HandShape => ({ id, label: id, ...s })

const SHAPES = {
  A: shape("A", { fingers: allFingers(CURLED), thumb: THUMB_ALONGSIDE }),
  B: shape("B", { fingers: allFingers(EXT), thumb: THUMB_FOLDED }),
  C: shape("C", { fingers: allFingers(C_CURVE), thumb: { abduct: 0.55, oppose: 0.3, flex: 0.2 }, rotation: { roll: -60 } }),
  D: shape("D", {
    fingers: { index: EXT, middle: O_CURVE, ring: O_CURVE, pinky: O_CURVE },
    thumb: THUMB_PINCH,
  }),
  E: shape("E", { fingers: allFingers({ mcp: 25, pip: 100, dip: 70 }), thumb: { abduct: 0, oppose: 0.9, flex: 0.75 } }),
  F: shape("F", {
    fingers: {
      index: { mcp: 40, pip: 70, dip: 40 },
      middle: { ...EXT, spread: 3 },
      ring: { ...EXT, spread: 0 },
      pinky: { ...EXT, spread: -6 },
    },
    thumb: THUMB_PINCH,
  }),
  G: shape("G", {
    fingers: { index: EXT, middle: CURLED, ring: CURLED, pinky: CURLED },
    thumb: { abduct: 0.35, oppose: 0, flex: 0 },
    rotation: { tilt: 90 },
  }),
  H: shape("H", {
    fingers: { index: EXT, middle: EXT, ring: CURLED, pinky: CURLED },
    thumb: THUMB_ACROSS,
    rotation: { tilt: 90 },
  }),
  I: shape("I", { fingers: { index: CURLED, middle: CURLED, ring: CURLED, pinky: EXT }, thumb: THUMB_ACROSS }),
  K: shape("K", {
    fingers: { index: EXT, middle: { mcp: 45, pip: 0, dip: 0 }, ring: CURLED, pinky: CURLED },
    thumb: { abduct: 0.3, oppose: 0.4, flex: 0.1 },
  }),
  L: shape("L", { fingers: { index: EXT, middle: CURLED, ring: CURLED, pinky: CURLED }, thumb: THUMB_OUT }),
  M: shape("M", {
    fingers: { index: EXT, middle: EXT, ring: EXT, pinky: CURLED },
    thumb: THUMB_FOLDED,
    rotation: { tilt: 180 },
  }),
  N: shape("N", {
    fingers: { index: EXT, middle: EXT, ring: CURLED, pinky: CURLED },
    thumb: THUMB_FOLDED,
    rotation: { tilt: 180 },
  }),
  O: shape("O", { fingers: allFingers(O_CURVE), thumb: { abduct: 0.3, oppose: 0.75, flex: 0.35 }, rotation: { roll: -60 } }),
  P: shape("P", {
    fingers: { index: EXT, middle: { mcp: 60, pip: 0, dip: 0 }, ring: CURLED, pinky: CURLED },
    thumb: { abduct: 0.3, oppose: 0.4, flex: 0.1 },
    rotation: { tilt: 160 },
  }),
  Q: shape("Q", {
    fingers: { index: HOOK, middle: CURLED, ring: CURLED, pinky: CURLED },
    thumb: THUMB_PINCH,
    rotation: { tilt: 160 },
  }),
  R: shape("R", {
    fingers: { index: { ...EXT, spread: -9 }, middle: { ...EXT, spread: 6 }, ring: CURLED, pinky: CURLED },
    thumb: THUMB_ACROSS,
  }),
  S: shape("S", { fingers: allFingers(CURLED), thumb: THUMB_ACROSS }),
  T: shape("T", {
    fingers: { index: { mcp: 70, pip: 75, dip: 40 }, middle: EXT, ring: EXT, pinky: EXT },
    thumb: { abduct: 0.2, oppose: 0.5, flex: 0.2 },
  }),
  U: shape("U", { fingers: { index: EXT, middle: EXT, ring: CURLED, pinky: CURLED }, thumb: THUMB_ACROSS }),
  V: shape("V", {
    fingers: { index: { ...EXT, spread: 6 }, middle: { ...EXT, spread: -4 }, ring: CURLED, pinky: CURLED },
    thumb: THUMB_ACROSS,
  }),
  W: shape("W", {
    fingers: { index: { ...EXT, spread: 12 }, middle: EXT, ring: { ...EXT, spread: -12 }, pinky: CURLED },
    thumb: THUMB_ACROSS,
  }),
  X: shape("X", { fingers: { index: HOOK, middle: CURLED, ring: CURLED, pinky: CURLED }, thumb: THUMB_ACROSS }),
  Y: shape("Y", { fingers: { index: CURLED, middle: CURLED, ring: CURLED, pinky: { ...EXT, spread: -10 } }, thumb: THUMB_OUT }),
  Z: shape("Z", { fingers: { index: EXT, middle: CURLED, ring: CURLED, pinky: CURLED }, thumb: THUMB_ACROSS }),
} as const satisfies Record<string, HandShape>

export const LETTER_SHAPES: Readonly<Record<string, HandShape>> = SHAPES

const letter = (l: string, s: HandShape, motion: LetterMotion = "none"): Letter => ({ letter: l, shape: s, motion })

export const ALPHABET: readonly Letter[] = [
  letter("A", SHAPES.A),
  letter("B", SHAPES.B),
  letter("C", SHAPES.C),
  letter("D", SHAPES.D),
  letter("E", SHAPES.E),
  letter("F", SHAPES.F),
  letter("G", SHAPES.G),
  letter("H", SHAPES.H),
  letter("I", SHAPES.I),
  letter("J", SHAPES.I, "j"),
  letter("K", SHAPES.K, "up"),
  letter("L", SHAPES.L),
  letter("LL", SHAPES.L, "down"),
  letter("M", SHAPES.M),
  letter("N", SHAPES.N),
  letter("Ñ", SHAPES.N, "wave"),
  letter("O", SHAPES.O),
  letter("P", SHAPES.P),
  letter("Q", SHAPES.Q, "twist"),
  letter("R", SHAPES.R),
  letter("RR", SHAPES.R, "wave"),
  letter("S", SHAPES.S),
  letter("T", SHAPES.T),
  letter("U", SHAPES.U),
  letter("V", SHAPES.V),
  letter("W", SHAPES.W),
  letter("X", SHAPES.X, "twist"),
  letter("Y", SHAPES.Y),
  letter("Z", SHAPES.Z, "z"),
]

export const STATIC_LETTERS: readonly Letter[] = ALPHABET.filter((l) => l.motion === "none")

const BY_LETTER = new Map(ALPHABET.map((l) => [l.letter, l]))
export const getLetter = (l: string): Letter | undefined => BY_LETTER.get(l.toUpperCase())

/**
 * Descompone una palabra en unidades dactilológicas respetando dígrafos (LL, RR) y Ñ.
 * Las vocales acentuadas se normalizan; los caracteres no soportados se descartan.
 */
export const spellWord = (word: string): string[] => {
  const clean = word.toUpperCase().replace(/Ñ/g, "\u0000").normalize("NFD").replace(/[̀-ͯ]/g, "").replaceAll("\u0000", "Ñ")
  const out: string[] = []
  for (let i = 0; i < clean.length; i++) {
    const pair = clean.slice(i, i + 2)
    if (pair === "LL" || pair === "RR") {
      out.push(pair)
      i++
      continue
    }
    const ch = clean[i] ?? ""
    if (BY_LETTER.has(ch)) out.push(ch)
  }
  return out
}

/** Configuraciones manuales adicionales usadas por el léxico de palabras. */
export const WORD_SHAPES = {
  OPEN: shape("OPEN", {
    fingers: { index: { ...EXT, spread: 12 }, middle: EXT, ring: { ...EXT, spread: -10 }, pinky: { ...EXT, spread: -18 } },
    thumb: { abduct: 0.85, oppose: 0, flex: 0 },
  }),
  FLAT: shape("FLAT", { fingers: allFingers(EXT), thumb: { abduct: 0.1, oppose: 0.1, flex: 0 } }),
  POINT: shape("POINT", { fingers: { index: EXT, middle: CURLED, ring: CURLED, pinky: CURLED }, thumb: THUMB_ACROSS }),
  BENT: shape("BENT", { fingers: allFingers(BENT_FLAT), thumb: { abduct: 0.3, oppose: 0.2, flex: 0 } }),
  CLAW: shape("CLAW", { fingers: allFingers(HOOK), thumb: { abduct: 0.6, oppose: 0.2, flex: 0.4 } }),
  THUMB_UP: shape("THUMB_UP", { fingers: allFingers(CURLED), thumb: { abduct: 0.9, oppose: 0, flex: 0.2 }, rotation: { tilt: 70 } }),
} as const satisfies Record<string, HandShape>

export const ALL_SHAPES: Readonly<Record<string, HandShape>> = { ...SHAPES, ...WORD_SHAPES }
