import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Search, Trash2 } from "lucide-react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { Alert, Badge, Button, EmptyState, IconButton, Input, ProgressBar, Slider, Spinner, Switch, TabPanel, Tabs, Tag, TextArea } from "."

function ControlledSwitch({ onChange }: { onChange?: (v: boolean) => void }) {
  const [on, setOn] = useState(false)
  return (
    <Switch
      checked={on}
      onChange={(v) => {
        setOn(v)
        onChange?.(v)
      }}
      label="Visualizar"
      description="desc"
    />
  )
}

describe("Switch", () => {
  it("alterna aria-checked con clic y teclado", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ControlledSwitch onChange={onChange} />)
    const sw = screen.getByRole("switch", { name: "Visualizar" })
    expect(sw).toHaveAttribute("aria-checked", "false")
    await user.click(sw)
    expect(sw).toHaveAttribute("aria-checked", "true")
    sw.focus()
    await user.keyboard(" ")
    expect(sw).toHaveAttribute("aria-checked", "false")
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(sw).toHaveAccessibleDescription("desc")
  })

  it("al pulsar la etiqueta también alterna", async () => {
    const user = userEvent.setup()
    render(<ControlledSwitch />)
    await user.click(screen.getByText("Visualizar"))
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true")
  })

  it("deshabilitado no cambia", async () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onChange={onChange} label="X" disabled />)
    await userEvent.click(screen.getByRole("switch"))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("Button", () => {
  it("dispara onClick y respeta disabled", async () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>Enviar</Button>)
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }))
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(
      <Button onClick={onClick} disabled>
        Enviar
      </Button>,
    )
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled()
  })

  it("loading deshabilita y marca aria-busy", async () => {
    const onClick = vi.fn()
    render(
      <Button onClick={onClick} loading icon={Search}>
        Buscar
      </Button>,
    )
    const btn = screen.getByRole("button", { name: "Buscar" })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute("aria-busy", "true")
    await userEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })

  it("type=button por defecto", () => {
    render(<Button>Ok</Button>)
    expect(screen.getByRole("button")).toHaveAttribute("type", "button")
  })
})

describe("IconButton", () => {
  it("usa la etiqueta como nombre accesible y aria-pressed", () => {
    render(<IconButton icon={Trash2} label="Borrar" pressed />)
    const btn = screen.getByRole("button", { name: "Borrar" })
    expect(btn).toHaveAttribute("aria-pressed", "true")
    expect(btn).toHaveAttribute("title", "Borrar")
  })
})

describe("Tabs", () => {
  function Demo() {
    const [v, setV] = useState<"a" | "b" | "c">("a")
    return (
      <>
        <Tabs
          idPrefix="t"
          label="Demo"
          value={v}
          onChange={setV}
          items={[
            { id: "a", label: "Uno" },
            { id: "b", label: "Dos" },
            { id: "c", label: "Tres" },
          ]}
        />
        <TabPanel idPrefix="t" value={v}>
          Panel {v}
        </TabPanel>
      </>
    )
  }

  it("navega con flechas y enlaza el panel", async () => {
    const user = userEvent.setup()
    render(<Demo />)
    const first = screen.getByRole("tab", { name: "Uno" })
    expect(first).toHaveAttribute("aria-selected", "true")
    first.focus()
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("tab", { name: "Dos" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("tab", { name: "Dos" })).toHaveFocus()
    await user.keyboard("{End}")
    expect(screen.getByRole("tabpanel", { name: "Tres" })).toHaveTextContent("Panel c")
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("tab", { name: "Uno" })).toHaveAttribute("aria-selected", "true")
  })
})

describe("otros componentes", () => {
  it("Tag removible", async () => {
    const onRemove = vi.fn()
    render(
      <Tag onRemove={onRemove} removeLabel="Quitar A">
        A
      </Tag>,
    )
    await userEvent.click(screen.getByRole("button", { name: "Quitar A" }))
    expect(onRemove).toHaveBeenCalled()
  })

  it("Input y TextArea quedan asociados a su etiqueta", async () => {
    render(
      <>
        <Input label="Nombre" hint="ayuda" />
        <TextArea label="Mensaje" />
      </>,
    )
    await userEvent.type(screen.getByLabelText("Nombre"), "Ana")
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana")
    expect(screen.getByLabelText("Nombre")).toHaveAccessibleDescription("ayuda")
    expect(screen.getByLabelText("Mensaje").tagName).toBe("TEXTAREA")
  })

  it("Slider informa el valor formateado", () => {
    const onChange = vi.fn()
    render(<Slider label="Velocidad" min={0.5} max={1.5} step={0.25} value={1} onChange={onChange} format={(v) => `${v}×`} />)
    const slider = screen.getByRole("slider", { name: /Velocidad/ })
    expect(slider).toHaveAttribute("aria-valuetext", "1×")
  })

  it("Spinner, Alert, Badge, EmptyState y ProgressBar", () => {
    render(
      <>
        <Spinner label="Cargando datos" />
        <Alert tone="danger" title="Error">
          detalle
        </Alert>
        <Badge tone="success">Listo</Badge>
        <EmptyState icon={Search} title="Vacío" description="nada" />
        <ProgressBar value={0.42} label="Progreso" />
      </>,
    )
    expect(screen.getByRole("status")).toHaveTextContent("Cargando datos")
    expect(screen.getByRole("alert")).toHaveTextContent("Error")
    expect(screen.getByText("Listo")).toBeInTheDocument()
    expect(screen.getByText("Vacío")).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "Progreso" })).toHaveAttribute("aria-valuenow", "42")
  })
})
