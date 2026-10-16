import { createContext, useContext } from "react"

export interface Settings {
  /** Esqueleto de landmarks + panel del vector de características. */
  readonly showVectorization: boolean
  /** Reproducir automáticamente el audio sintetizado. */
  readonly autoplayAudio: boolean
  /** Enviar segmentos al servidor automáticamente cuando la mano se detiene. */
  readonly autoSegment: boolean
  /** Render del avatar: modelo 3D (VRM) o figura 2D (SVG). */
  readonly avatarView: AvatarViewMode
}

export type AvatarViewMode = "3d" | "2d"

export interface SettingsContextValue extends Settings {
  readonly update: (patch: Partial<Settings>) => void
}

export const DEFAULT_SETTINGS: Settings = { showVectorization: true, autoplayAudio: true, autoSegment: true, avatarView: "3d" }
export const SETTINGS_STORAGE_KEY = "senas.settings.v1"

export const loadSettings = (): Settings => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export const SettingsContext = createContext<SettingsContextValue | null>(null)

export const useSettings = (): SettingsContextValue => {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error("useSettings debe usarse dentro de <SettingsProvider>")
  return ctx
}
