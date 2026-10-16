import { type ReactNode, useEffect, useMemo, useState } from "react"
import { loadSettings, SETTINGS_STORAGE_KEY, type Settings, SettingsContext, type SettingsContextValue } from "./settings"

export function SettingsProvider({ children, initial }: { readonly children: ReactNode; readonly initial?: Partial<Settings> }) {
  const [settings, setSettings] = useState<Settings>(() => ({ ...loadSettings(), ...initial }))

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // almacenamiento no disponible (modo privado): se ignora
    }
  }, [settings])

  const value = useMemo<SettingsContextValue>(
    () => ({ ...settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }),
    [settings],
  )
  return <SettingsContext value={value}>{children}</SettingsContext>
}
