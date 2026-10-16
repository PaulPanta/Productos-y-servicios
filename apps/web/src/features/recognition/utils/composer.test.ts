import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { useMessageComposer } from "../hooks/useMessageComposer"
import { composeLocally, composerReducer, initialComposerState } from "./composer"

describe("composerReducer", () => {
  it("añade tokens con ids crecientes e ignora etiquetas vacías", () => {
    let s = composerReducer(initialComposerState, { type: "add", kind: "letter", label: "A" })
    s = composerReducer(s, { type: "add", kind: "word", label: "HOLA" })
    s = composerReducer(s, { type: "add", kind: "word", label: "  " })
    expect(s.tokens.map((t) => [t.id, t.label])).toEqual([
      [1, "A"],
      [2, "HOLA"],
    ])
    expect(s.stale).toBe(true)
  })

  it("remove, undo y clear", () => {
    let s = composerReducer(initialComposerState, { type: "add", kind: "letter", label: "A" })
    s = composerReducer(s, { type: "add", kind: "letter", label: "B" })
    s = composerReducer(s, { type: "remove", id: 1 })
    expect(s.tokens.map((t) => t.label)).toEqual(["B"])
    s = composerReducer(s, { type: "undo" })
    expect(s.tokens).toHaveLength(0)
    expect(composerReducer(s, { type: "undo" })).toBe(s)
    s = composerReducer(s, { type: "add", kind: "letter", label: "C" })
    s = composerReducer(s, { type: "setSentence", sentence: "c", fromTokens: true })
    expect(s.stale).toBe(false)
    s = composerReducer(s, { type: "clear" })
    expect(s.tokens).toHaveLength(0)
    expect(s.sentence).toBe("")
    expect(s.nextId).toBe(4)
  })
})

describe("composeLocally", () => {
  it("une letras consecutivas en palabras y convierte glosas", () => {
    expect(
      composeLocally([
        { kind: "word", label: "HOLA" },
        { kind: "word", label: "YO" },
        { kind: "letter", label: "A" },
        { kind: "letter", label: "N" },
        { kind: "letter", label: "A" },
        { kind: "word", label: "BUENOS-DIAS" },
      ]),
    ).toBe("Hola yo ana buenos días.")
  })
  it("cadena vacía sin tokens", () => {
    expect(composeLocally([])).toBe("")
  })
})

describe("useMessageComposer", () => {
  it("expone acciones estables que actualizan el estado", () => {
    const { result } = renderHook(() => useMessageComposer())
    const add = result.current.add
    act(() => result.current.add("word", "GRACIAS"))
    act(() => result.current.add("letter", "B"))
    expect(result.current.tokens).toHaveLength(2)
    expect(result.current.add).toBe(add)
    act(() => result.current.setSentence("Gracias b.", true))
    expect(result.current.sentence).toBe("Gracias b.")
    expect(result.current.stale).toBe(false)
    act(() => result.current.remove(result.current.tokens[0]!.id))
    expect(result.current.tokens.map((t) => t.label)).toEqual(["B"])
    expect(result.current.stale).toBe(true)
  })
})
