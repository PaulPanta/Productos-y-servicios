import { useMemo, useReducer } from "react"
import { composerReducer, initialComposerState, type TokenKind } from "../utils/composer"

/** Estado del mensaje en construcción (tokens reconocidos + frase). */
export const useMessageComposer = () => {
  const [state, dispatch] = useReducer(composerReducer, initialComposerState)
  const actions = useMemo(
    () => ({
      add: (kind: TokenKind, label: string) => dispatch({ type: "add", kind, label }),
      remove: (id: number) => dispatch({ type: "remove", id }),
      undo: () => dispatch({ type: "undo" }),
      clear: () => dispatch({ type: "clear" }),
      setSentence: (sentence: string, fromTokens = false) => dispatch({ type: "setSentence", sentence, fromTokens }),
    }),
    [],
  )
  return { ...state, ...actions }
}

export type MessageComposer = ReturnType<typeof useMessageComposer>
