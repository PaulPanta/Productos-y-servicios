import { useContext, useState } from "react"
import { type AvatarViewMode, SettingsContext } from "../../../app/settings"

/**
 * Vista del avatar (3D/2D) persistida con las preferencias de la app. Fuera de un
 * `SettingsProvider` (p. ej. pruebas aisladas) usa estado local.
 */
export const useAvatarView = (): readonly [AvatarViewMode, (v: AvatarViewMode) => void] => {
  const settings = useContext(SettingsContext)
  const [local, setLocal] = useState<AvatarViewMode>("3d")
  if (settings) return [settings.avatarView, (avatarView) => settings.update({ avatarView })] as const
  return [local, setLocal] as const
}
