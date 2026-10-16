import { act, render, renderHook, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { useMessageComposer } from "../hooks/useMessageComposer"
import { FeatureVectorPanel } from "./FeatureVectorPanel"
import { LivePrediction } from "./LivePrediction"
import { MessageComposerView } from "./MessageComposerView"
import { RecognitionResult } from "./RecognitionResult"

describe("MessageComposerView", () => {
  it("muestra fichas removibles y habilita acciones", async () => {
    const user = userEvent.setup()
    const { result } = renderHook(() => useMessageComposer())
    act(() => {
      result.current.add("word", "HOLA")
      result.current.add("letter", "A")
    })
    const onCompose = vi.fn()
    const onSpeak = vi.fn()
    const { rerender } = render(
      <MessageComposerView
        composer={result.current}
        onCompose={onCompose}
        composing={false}
        onSpeak={onSpeak}
        speaking={false}
        error={null}
      />,
    )
    expect(screen.getByTestId("composer-tokens")).toHaveTextContent("HOLA")
    await user.click(screen.getByRole("button", { name: "Componer frase" }))
    await user.click(screen.getByRole("button", { name: "Hablar y enviar" }))
    expect(onCompose).toHaveBeenCalled()
    expect(onSpeak).toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Quitar HOLA" }))
    rerender(
      <MessageComposerView
        composer={result.current}
        onCompose={onCompose}
        composing={false}
        onSpeak={onSpeak}
        speaking={false}
        error={null}
      />,
    )
    expect(screen.queryByText("HOLA")).not.toBeInTheDocument()
  })

  it("vacío: estado vacío y botones deshabilitados", () => {
    const { result } = renderHook(() => useMessageComposer())
    render(
      <MessageComposerView
        composer={result.current}
        onCompose={vi.fn()}
        composing={false}
        onSpeak={vi.fn()}
        speaking={false}
        error={null}
      />,
    )
    expect(screen.getByText("Aún no hay señas")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Componer frase" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Hablar y enviar" })).toBeDisabled()
  })
})

describe("RecognitionResult", () => {
  it("acepta la mejor opción o una alternativa", async () => {
    const onAccept = vi.fn()
    const onDiscard = vi.fn()
    render(
      <RecognitionResult
        outcome={{
          best: { kind: "word", label: "GRACIAS", score: 0.82 },
          candidates: [
            { kind: "word", label: "GRACIAS", score: 0.82 },
            { kind: "word", label: "MAL", score: 0.1 },
          ],
          source: "server",
          frames: 30,
        }}
        onAccept={onAccept}
        onDiscard={onDiscard}
      />,
    )
    expect(screen.getByText("82%")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /MAL/ }))
    expect(onAccept).toHaveBeenCalledWith({ kind: "word", label: "MAL", score: 0.1 })
    await userEvent.click(screen.getByRole("button", { name: "Aceptar" }))
    expect(onAccept).toHaveBeenLastCalledWith({ kind: "word", label: "GRACIAS", score: 0.82 })
    await userEvent.click(screen.getByRole("button", { name: "Descartar" }))
    expect(onDiscard).toHaveBeenCalled()
  })
})

describe("FeatureVectorPanel y LivePrediction", () => {
  it("dibuja 63 + 29 barras", () => {
    render(
      <FeatureVectorPanel
        vector={{ normalized: Array.from({ length: 63 }, (_, i) => (i % 7) / 7 - 0.4), features: Array(29).fill(0.5) }}
      />,
    )
    expect(screen.getByTestId("vector-landmarks").querySelectorAll(".vector-bars__cell")).toHaveLength(63)
    expect(screen.getByTestId("vector-features").querySelectorAll(".vector-bars__cell")).toHaveLength(29)
  })

  it("sin mano muestra estado vacío", () => {
    render(<FeatureVectorPanel vector={null} />)
    expect(screen.getByText("Sin mano detectada")).toBeInTheDocument()
  })

  it("muestra la letra, la confianza y el top-3", () => {
    render(
      <LivePrediction
        prediction={{
          label: "L",
          confidence: 0.9,
          distance: 0.1,
          topK: [
            { label: "L", score: 0.9 },
            { label: "G", score: 0.06 },
            { label: "D", score: 0.04 },
          ],
        }}
        onCapture={vi.fn()}
        capturing={false}
        canCapture
      />,
    )
    expect(screen.getByTestId("live-letter")).toHaveTextContent("L")
    expect(screen.getByRole("list", { name: "Tres letras más probables" }).children).toHaveLength(3)
    expect(screen.getByRole("button", { name: "Capturar letra" })).toBeEnabled()
  })
})
