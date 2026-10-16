import { Box, Square } from "lucide-react"
import { lazy, type ReactNode, Suspense, useId, useState } from "react"
import type { AvatarViewMode } from "../../../app/settings"
import { Alert, Spinner, type TabItem, Tabs } from "../../../components/ui"
import { type AvatarClock, hasWebGL } from "./clock"
import { useAvatarView } from "./useAvatarView"
import "./avatar3d.css"

const Avatar3D = lazy(() => import("./Avatar3D"))

const VIEW_ITEMS: readonly TabItem<AvatarViewMode>[] = [
  { id: "3d", label: "3D", icon: Box },
  { id: "2d", label: "2D", icon: Square },
]

export interface AvatarRenderer {
  /** `true` si el reproductor debe dibujar el avatar 2D. */
  readonly show2d: boolean
  /** Selector 3D/2D + aviso de respaldo + lienzo 3D (si aplica). */
  readonly element: ReactNode
  /** Atributos ARIA del escenario 2D (panel de la pestaña "2D"). */
  readonly panel2d: { readonly id: string; readonly role: "tabpanel"; readonly "aria-labelledby": string }
}

/**
 * Elige el render del avatar (3D por defecto, persistido en preferencias) y cae al 2D si no hay
 * WebGL o el modelo no carga. El lienzo 3D vive fuera del escenario con `key` para no recargar el
 * modelo con cada frase; ambos renders leen el mismo reloj.
 */
export const useAvatarRenderer = (clock: AvatarClock): AvatarRenderer => {
  const [view, setView] = useAvatarView()
  const [failure, setFailure] = useState<string | null>(() =>
    hasWebGL() ? null : "Tu navegador no admite WebGL; se muestra el avatar 2D.",
  )
  const idPrefix = useId()
  const use3d = view === "3d" && !failure
  const element = (
    <>
      <div className="avatar-view">
        <Tabs
          idPrefix={idPrefix}
          items={VIEW_ITEMS}
          value={view}
          onChange={setView}
          label="Vista del avatar"
          className="avatar-view__tabs"
        />
      </div>
      {view === "3d" && failure && (
        <Alert tone="info" title="Avatar 3D no disponible" className="avatar-view__alert">
          {failure}
        </Alert>
      )}
      {use3d && (
        <div
          className="avatar-player__stage avatar-player__stage--3d"
          id={`${idPrefix}-panel-3d`}
          role="tabpanel"
          aria-labelledby={`${idPrefix}-tab-3d`}
        >
          <Suspense
            fallback={
              <div className="avatar3d" data-state="loading">
                <div className="avatar3d__loading">
                  <Spinner size={22} label="Cargando avatar 3D" />
                  <span className="avatar3d__progress">Cargando avatar 3D… 0%</span>
                </div>
              </div>
            }
          >
            <Avatar3D clock={clock} onError={setFailure} title="Avatar 3D en lengua de señas" />
          </Suspense>
        </div>
      )}
    </>
  )
  return {
    show2d: !use3d,
    element,
    panel2d: { id: `${idPrefix}-panel-2d`, role: "tabpanel", "aria-labelledby": `${idPrefix}-tab-${view}` },
  }
}
