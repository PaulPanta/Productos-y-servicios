import type { BodyAnchors } from "@senas/shared"
import { useEffect, useState } from "react"
import { createFrameStore, type FrameStore } from "../utils/frameStore"
import { loadTrackers, type Trackers } from "../utils/mediapipe"
import { toCaptureFrame } from "../utils/toCaptureFrame"

export type TrackingStatus = "idle" | "loading" | "ready" | "error"

export interface TrackingStats {
  readonly fps: number
  readonly hands: number
}

export interface HandTracking {
  readonly status: TrackingStatus
  readonly error: string | null
  readonly delegate: "GPU" | "CPU" | null
  /** Último frame (actualizado a ~30 fps sin re-render). */
  readonly store: FrameStore
  /** Estadísticas con actualización limitada (~2 Hz). */
  readonly stats: TrackingStats
}

const STATS_INTERVAL_MS = 500

/**
 * Bucle de detección con requestAnimationFrame sobre un <video>. Publica cada `CaptureFrame` en un
 * almacén externo; el estado de React sólo se actualiza para estadísticas y cambios de estado.
 */
export const useHandTracking = (
  videoRef: React.RefObject<HTMLVideoElement | null>,
  options: { enabled: boolean; withPose?: boolean },
): HandTracking => {
  const { enabled, withPose = true } = options
  const [store] = useState(createFrameStore)
  const [trackers, setTrackers] = useState<Trackers | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<TrackingStats>({ fps: 0, hands: 0 })

  // Carga perezosa de los modelos la primera vez que se habilita.
  useEffect(() => {
    if (!enabled || trackers) return
    let cancelled = false
    loadTrackers(withPose)
      .then((t) => {
        if (!cancelled) {
          setTrackers(t)
          setError(null)
        }
      })
      .catch(() => {
        if (!cancelled) setError("No se pudieron cargar los modelos de MediaPipe (¿sin conexión a internet?).")
      })
    return () => {
      cancelled = true
    }
  }, [enabled, withPose, trackers])

  // Bucle de detección.
  useEffect(() => {
    if (!enabled || !trackers) return
    let raf = 0
    let lastVideoTime = -1
    let frames = 0
    let windowStart = performance.now()
    let tick = 0
    let anchors: BodyAnchors | undefined

    const loop = () => {
      raf = requestAnimationFrame(loop)
      const video = videoRef.current
      if (!video || video.readyState < 2 || video.currentTime === lastVideoTime) return
      lastVideoTime = video.currentTime
      const now = performance.now()
      try {
        const hands = trackers.hands.detectForVideo(video, now)
        // La pose cambia poco: se estima cada 3 frames.
        if (trackers.pose && tick++ % 3 === 0) {
          const p = toCaptureFrame(now, { landmarks: [], handedness: [] }, trackers.pose.detectForVideo(video, now))
          anchors = p.anchors ?? anchors
        }
        const frame = toCaptureFrame(now, hands)
        store.set(anchors ? { ...frame, anchors } : frame)
        frames++
        if (now - windowStart >= STATS_INTERVAL_MS) {
          const fps = Math.round((frames * 1000) / (now - windowStart))
          frames = 0
          windowStart = now
          setStats((s) => (s.fps === fps && s.hands === frame.hands.length ? s : { fps, hands: frame.hands.length }))
        }
      } catch {
        // Frames corruptos ocasionales: se ignoran.
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      store.set(null)
    }
  }, [enabled, trackers, videoRef, store])

  const status: TrackingStatus = !enabled ? "idle" : error ? "error" : trackers ? "ready" : "loading"
  return { status, error, delegate: trackers?.delegate ?? null, store, stats }
}
