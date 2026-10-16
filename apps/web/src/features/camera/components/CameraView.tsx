import { Camera, CameraOff, Loader2, VideoOff } from "lucide-react"
import { type ReactNode, useEffect, useRef } from "react"
import { Badge, Button } from "../../../components/ui"
import { cx } from "../../../lib/cx"
import type { CameraState } from "../hooks/useCamera"
import type { HandTracking } from "../hooks/useHandTracking"
import { drawOverlay, type OverlayColors } from "../utils/drawOverlay"

interface CameraViewProps {
  readonly camera: CameraState
  readonly tracking: HandTracking
  /** Muestra el esqueleto de landmarks sobre el video. */
  readonly showOverlay: boolean
  readonly children?: ReactNode
  readonly className?: string
}

const readColors = (el: Element): OverlayColors => {
  const css = getComputedStyle(el)
  return {
    bone: css.getPropertyValue("--viz-bone").trim() || "#22d3ee",
    joint: css.getPropertyValue("--viz-joint").trim() || "#f472b6",
    anchor: "rgba(250, 204, 21, 0.9)",
  }
}

/** Video de la cámara (espejado) con canvas superpuesto para la vectorización de la mano. */
export function CameraView({ camera, tracking, showOverlay, children, className }: CameraViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { videoRef, status } = camera
  const { store } = tracking

  useEffect(() => {
    const canvas = canvasRef.current
    if (!showOverlay || !canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const colors = readColors(canvas)
    const unsubscribe = store.subscribe((frame) => {
      const video = videoRef.current
      if (video?.videoWidth && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
      }
      drawOverlay(ctx, frame, colors)
    })
    return () => {
      unsubscribe()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [showOverlay, store, videoRef])

  const active = status === "active"

  return (
    <div className={cx("camera-view", className)} data-active={active || undefined}>
      <video ref={videoRef} className="camera-view__video" playsInline muted aria-label="Vista de la cámara" />
      {showOverlay && (
        // biome-ignore lint/a11y/noAriaHiddenOnFocusable: el <canvas> no es enfocable (no tiene tabIndex) y solo dibuja una superposición decorativa del esqueleto de la mano; ocultarlo a lectores de pantalla es lo correcto
        <canvas ref={canvasRef} className="camera-view__overlay" data-testid="landmark-overlay" aria-hidden="true" />
      )}

      {!active && <CameraPlaceholder camera={camera} />}

      {active && (
        <div className="camera-view__badges">
          {tracking.status === "loading" && (
            <Badge tone="warning" icon={Loader2}>
              Cargando MediaPipe…
            </Badge>
          )}
          {tracking.status === "ready" && (
            <Badge tone={tracking.stats.hands > 0 ? "success" : "neutral"}>
              {tracking.stats.hands > 0 ? `${tracking.stats.hands} mano${tracking.stats.hands > 1 ? "s" : ""}` : "Sin manos"} ·{" "}
              {tracking.stats.fps} fps
            </Badge>
          )}
          {tracking.status === "error" && <Badge tone="danger">Detección no disponible</Badge>}
        </div>
      )}
      {active && (
        <div className="camera-view__actions">
          <Button size="sm" variant="secondary" icon={CameraOff} onClick={camera.stop}>
            Apagar
          </Button>
        </div>
      )}
      {children}
    </div>
  )
}

function CameraPlaceholder({ camera }: { readonly camera: CameraState }) {
  const blocked = camera.status === "denied" || camera.status === "unavailable" || camera.status === "error"
  return (
    <div className="camera-view__placeholder">
      <span className="camera-view__placeholder-icon" aria-hidden="true">
        {blocked ? <VideoOff size={28} /> : <Camera size={28} />}
      </span>
      <p className="camera-view__placeholder-title">
        {camera.status === "denied"
          ? "Sin permiso de cámara"
          : camera.status === "unavailable"
            ? "Cámara no disponible"
            : camera.status === "error"
              ? "No se pudo abrir la cámara"
              : "La cámara está apagada"}
      </p>
      <p className="camera-view__placeholder-text">
        {camera.error ?? "Activa la cámara para reconocer tus señas. El video se procesa sólo en tu navegador."}
      </p>
      <Button icon={Camera} loading={camera.status === "requesting"} onClick={() => void camera.start()}>
        {blocked ? "Reintentar" : "Activar cámara"}
      </Button>
    </div>
  )
}
