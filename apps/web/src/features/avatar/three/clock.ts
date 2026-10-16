import { getSign, type SignToken } from "@senas/shared"
import { buildTimeline, type Timeline } from "../utils/timeline"

/**
 * Reloj compartido entre el reproductor (controles, subtítulos) y el render 3D: el reproductor
 * publica la línea de tiempo y el instante actual; el avatar 3D lo lee en su propio bucle de render.
 */
export interface AvatarClock {
  timeline: Timeline
  timeMs: number
}

export const createAvatarClock = (): AvatarClock => ({ timeline: buildTimeline([]), timeMs: 0 })

/** Detecta WebGL sin crear un contexto persistente (jsdom/navegadores antiguos → false). */
export const hasWebGL = (): boolean => {
  try {
    if (typeof window === "undefined" || typeof WebGLRenderingContext === "undefined") return false
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl")
    return !!gl
  } catch {
    return false
  }
}

/**
 * Pose congelada para capturas/depuración (`?pose=A`, `?pose=HOLA`, `?pose=reposo`).
 * Devuelve la línea de tiempo y el instante en que la seña o letra está en su ubicación.
 */
export const frozenPoseFromSearch = (search: string): AvatarClock | null => {
  const raw = new URLSearchParams(search).get("pose")
  if (!raw) return null
  const id = raw.trim().toUpperCase()
  if (id === "REPOSO" || id === "REST") return { timeline: buildTimeline([]), timeMs: 0 }
  const token: SignToken = getSign(id)
    ? { type: "sign", word: id.toLowerCase(), gloss: id }
    : { type: "fingerspell", word: id, letters: [id] }
  const timeline = buildTimeline([token])
  const seg = timeline.segments[1]
  return { timeline, timeMs: seg ? seg.start + 1 : 0 }
}
