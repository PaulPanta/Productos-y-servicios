import { signsToText } from "@senas/shared"

/** Estado del compositor de mensajes (persona sorda): tokens reconocidos → frase. */

export type TokenKind = "letter" | "word"

export interface ComposerToken {
  readonly id: number
  readonly kind: TokenKind
  readonly label: string
}

export interface ComposerState {
  readonly tokens: readonly ComposerToken[]
  /** Frase generada (editable). */
  readonly sentence: string
  /** La frase no corresponde a los tokens actuales. */
  readonly stale: boolean
  readonly nextId: number
}

export type ComposerAction =
  | { readonly type: "add"; readonly kind: TokenKind; readonly label: string }
  | { readonly type: "remove"; readonly id: number }
  | { readonly type: "undo" }
  | { readonly type: "clear" }
  | { readonly type: "setSentence"; readonly sentence: string; readonly fromTokens?: boolean }

export const initialComposerState: ComposerState = { tokens: [], sentence: "", stale: false, nextId: 1 }

export const composerReducer = (state: ComposerState, action: ComposerAction): ComposerState => {
  switch (action.type) {
    case "add": {
      const label = action.label.trim()
      if (!label) return state
      return {
        ...state,
        tokens: [...state.tokens, { id: state.nextId, kind: action.kind, label }],
        nextId: state.nextId + 1,
        stale: true,
      }
    }
    case "remove":
      return { ...state, tokens: state.tokens.filter((t) => t.id !== action.id), stale: true }
    case "undo":
      return state.tokens.length === 0 ? state : { ...state, tokens: state.tokens.slice(0, -1), stale: true }
    case "clear":
      return { ...initialComposerState, nextId: state.nextId }
    case "setSentence":
      return { ...state, sentence: action.sentence, stale: action.fromTokens ? false : state.stale }
  }
}

/** Composición local de respaldo (sin servidor), idéntica a la del backend (`@senas/shared`). */
export const composeLocally = (tokens: readonly Pick<ComposerToken, "kind" | "label">[]): string =>
  signsToText({ tokens: tokens.map(({ kind, label }) => ({ kind, label })) }).text
