import type { ModelStatus } from "@senas/shared"
import type { BadgeTone } from "../../../components/ui"
import type { BackendState } from "../hooks/useHealth"

export const TASK_LABEL: Record<ModelStatus["task"], string> = {
  "sign-recognition": "Reconocimiento de señas",
  "speech-to-text": "Voz a texto",
  "text-to-speech": "Texto a voz",
}

export const MODEL_STATE: Record<ModelStatus["state"], { label: string; tone: BadgeTone }> = {
  idle: { label: "En espera", tone: "neutral" },
  loading: { label: "Cargando", tone: "warning" },
  ready: { label: "Listo", tone: "success" },
  error: { label: "Error", tone: "danger" },
}

export const BACKEND_STATE: Record<BackendState, { label: string; tone: BadgeTone }> = {
  checking: { label: "Comprobando servidor…", tone: "neutral" },
  offline: { label: "Servidor sin conexión", tone: "danger" },
  loading: { label: "Cargando modelos…", tone: "warning" },
  idle: { label: "Servidor listo · modelos en espera", tone: "primary" },
  degraded: { label: "Algún modelo falló", tone: "warning" },
  ready: { label: "Servidor listo", tone: "success" },
}
