import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { AvatarPlayer } from "../components/AvatarPlayer"

describe("AvatarPlayer 3D/2D", () => {
  it("sin WebGL (jsdom) cae al avatar 2D con un aviso y permite cambiar de vista", async () => {
    const user = userEvent.setup()
    render(<AvatarPlayer tokens={[{ type: "sign", word: "hola", gloss: "HOLA" }]} playId={1} autoPlay={false} />)
    const tab3d = screen.getByRole("tab", { name: "3D" })
    expect(tab3d).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText("Avatar 3D no disponible")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: /Avatar en reposo/ })).toBeInTheDocument()
    expect(screen.queryByTestId("avatar3d")).not.toBeInTheDocument()

    await user.click(screen.getByRole("tab", { name: "2D" }))
    expect(screen.getByRole("tab", { name: "2D" })).toHaveAttribute("aria-selected", "true")
    expect(screen.queryByText("Avatar 3D no disponible")).not.toBeInTheDocument()
    expect(screen.getByRole("img", { name: /Avatar en reposo/ })).toBeInTheDocument()
    // Los controles siguen funcionando igual.
    expect(screen.getByRole("button", { name: "Reproducir" })).toBeEnabled()
  })
})
