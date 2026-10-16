import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { HEALTH_READY } from "../../../test/fixtures"
import { mockFetch } from "../../../test/mockFetch"
import { renderWithProviders } from "../../../test/render"
import { backendState, healthRefetchInterval } from "../hooks/useHealth"
import { BackendAlert } from "./BackendAlert"
import { BackendStatusPill } from "./BackendStatusPill"
import { ModelStatusList } from "./ModelStatusList"

describe("ModelStatusList", () => {
  it("lista los modelos con su estado y licencia; precalentar llama a /speech/warmup", async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch({
      "GET /health": { json: HEALTH_READY },
      "POST /speech/warmup": { status: 202, json: { status: "accepted", models: [] } },
    })
    renderWithProviders(<ModelStatusList />)
    expect(await screen.findByText("Reconocimiento de señas")).toBeInTheDocument()
    expect(screen.getByText("Listo")).toBeInTheDocument()
    expect(screen.getByText("Cargando")).toBeInTheDocument()
    expect(screen.getByText("Error")).toBeInTheDocument()
    expect(screen.getByText("Licencia: MIT")).toBeInTheDocument()
    expect(screen.getByText(/1 min 5 s/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Precalentar modelos" }))
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, init]) => url === "/api/speech/warmup" && init?.method === "POST")).toBe(true),
    )
  })

  it("muestra error si el backend está apagado", async () => {
    mockFetch({ "GET /health": new TypeError("Failed to fetch") })
    renderWithProviders(<ModelStatusList />)
    expect(await screen.findByText("Servidor sin conexión")).toBeInTheDocument()
  })
})

describe("BackendStatusPill / BackendAlert", () => {
  it("offline: píldora y alerta con reintento", async () => {
    mockFetch({ "GET /health": new TypeError("Failed to fetch") })
    renderWithProviders(
      <>
        <BackendStatusPill />
        <BackendAlert />
      </>,
    )
    expect(await screen.findByRole("link", { name: /Servidor sin conexión/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument()
  })

  it("cargando: alerta con botón de precalentar", async () => {
    mockFetch({ "GET /health": { json: { ...HEALTH_READY, models: [{ ...HEALTH_READY.models[1]! }] } } })
    renderWithProviders(<BackendAlert />)
    expect(await screen.findByText("Cargando modelos de IA…")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Precalentar modelos" })).toBeInTheDocument()
  })
})

describe("helpers de salud", () => {
  it("sondea más rápido mientras cargan modelos", () => {
    expect(healthRefetchInterval(undefined, true)).toBe(5000)
    expect(healthRefetchInterval(HEALTH_READY, false)).toBeLessThan(2000)
    expect(healthRefetchInterval({ ...HEALTH_READY, models: [] }, false)).toBe(20_000)
  })
  it("deriva el estado global del backend", () => {
    expect(backendState(undefined, false, true)).toBe("checking")
    expect(backendState(undefined, true, false)).toBe("offline")
    expect(backendState(HEALTH_READY, false, false)).toBe("degraded")
    expect(backendState({ ...HEALTH_READY, models: [HEALTH_READY.models[0]!] }, false, false)).toBe("ready")
  })
})

describe("modelos perezosos", () => {
  it("idle: alerta informativa con precalentar", async () => {
    mockFetch({ "GET /health": { json: { ...HEALTH_READY, models: [{ ...HEALTH_READY.models[0]!, state: "idle" }] } } })
    renderWithProviders(<BackendAlert />)
    expect(await screen.findByText("Modelos de voz en espera")).toBeInTheDocument()
    expect(backendState({ ...HEALTH_READY, models: [{ ...HEALTH_READY.models[0]!, state: "idle" }] }, false, false)).toBe("idle")
  })
})
