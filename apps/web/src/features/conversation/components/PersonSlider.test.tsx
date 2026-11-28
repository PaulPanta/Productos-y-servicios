import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { type ConversationView, PersonSlider } from "./PersonSlider"

function Harness() {
  const [view, setView] = useState<ConversationView>("deaf")
  return (
    <PersonSlider
      view={view}
      onViewChange={setView}
      deaf={<button type="button">Activar cámara</button>}
      hearing={<textarea aria-label="Mensaje" />}
    />
  )
}

const swipe = (el: Element, from: number, to: number) => {
  fireEvent.touchStart(el, { touches: [{ clientX: from, clientY: 100 }] })
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: to, clientY: 104 }] })
}

describe("PersonSlider", () => {
  it("empieza en la persona sorda y deja la otra parte inerte", () => {
    render(<Harness />)
    expect(screen.getByRole("tab", { name: /Persona sorda/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tabpanel", { name: /Persona sorda/ })).not.toHaveAttribute("inert")
    expect(document.getElementById("duo-panel-hearing")).toHaveAttribute("inert")
  })

  it("el botón desliza a la persona oyente y de vuelta, sin desmontar ninguna parte", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole("tab", { name: /Persona oyente/ }))
    expect(document.querySelector(".duo")).toHaveAttribute("data-view", "hearing")
    expect(document.getElementById("duo-panel-deaf")).toHaveAttribute("inert")
    expect(screen.getByRole("button", { name: "Activar cámara", hidden: true })).toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: /Persona sorda/ }))
    expect(document.querySelector(".duo")).toHaveAttribute("data-view", "deaf")
  })

  it("las flechas del teclado cambian de parte", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    screen.getByRole("tab", { name: /Persona sorda/ }).focus()
    await user.keyboard("{ArrowRight}")
    expect(document.querySelector(".duo")).toHaveAttribute("data-view", "hearing")
  })

  it("un deslizamiento horizontal cambia de parte, en ambos sentidos", () => {
    const { container } = render(<Harness />)
    const viewport = container.querySelector(".duo__viewport") as Element
    swipe(viewport, 300, 120)
    expect(container.querySelector(".duo")).toHaveAttribute("data-view", "hearing")
    swipe(viewport, 100, 280)
    expect(container.querySelector(".duo")).toHaveAttribute("data-view", "deaf")
  })

  it("ignora deslizamientos cortos, verticales o sobre campos de texto", () => {
    const { container } = render(<Harness />)
    const viewport = container.querySelector(".duo__viewport") as Element
    swipe(viewport, 200, 170)
    fireEvent.touchStart(viewport, { touches: [{ clientX: 300, clientY: 100 }] })
    fireEvent.touchEnd(viewport, { changedTouches: [{ clientX: 150, clientY: 400 }] })
    expect(container.querySelector(".duo")).toHaveAttribute("data-view", "deaf")
    swipe(viewport, 300, 120)
    const area = screen.getByLabelText("Mensaje", { selector: "textarea" })
    swipe(area, 100, 300)
    expect(container.querySelector(".duo")).toHaveAttribute("data-view", "hearing")
  })
})
