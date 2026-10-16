import { useCallback, useEffect, useRef, useState } from "react"

export type CameraStatus = "idle" | "requesting" | "active" | "denied" | "unavailable" | "error"

export interface CameraState {
  readonly videoRef: React.RefObject<HTMLVideoElement | null>
  readonly status: CameraStatus
  readonly error: string | null
  readonly start: () => Promise<void>
  readonly stop: () => void
}

const describe = (err: unknown): { status: CameraStatus; message: string } => {
  const name = err instanceof DOMException ? err.name : ""
  if (name === "NotAllowedError" || name === "SecurityError")
    return { status: "denied", message: "Permiso de cámara denegado. Habilítalo en la configuración del navegador." }
  if (name === "NotFoundError" || name === "OverconstrainedError")
    return { status: "unavailable", message: "No se encontró ninguna cámara en este dispositivo." }
  if (name === "NotReadableError") return { status: "error", message: "La cámara está siendo usada por otra aplicación." }
  return { status: "error", message: "No se pudo iniciar la cámara." }
}

/** Gestiona getUserMedia para la cámara frontal y la conecta a un <video>. */
export const useCamera = (): CameraState => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>("idle")
  const [error, setError] = useState<string | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => {
      t.stop()
    })
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setStatus("idle")
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unavailable")
      setError("Este navegador no permite acceder a la cámara (se requiere HTTPS o localhost).")
      return
    }
    setStatus("requesting")
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => undefined)
      }
      setStatus("active")
    } catch (err) {
      const d = describe(err)
      setStatus(d.status)
      setError(d.message)
    }
  }, [])

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => {
        t.stop()
      })
    },
    [],
  )

  return { videoRef, status, error, start, stop }
}
