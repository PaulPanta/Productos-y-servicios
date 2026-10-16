import { useCallback, useEffect, useRef, useState } from "react"
import { pickRecorderMime, rmsLevel } from "../utils/mime"

export type RecorderStatus = "idle" | "requesting" | "recording" | "denied" | "unavailable" | "error"

export interface Recorder {
  readonly status: RecorderStatus
  readonly error: string | null
  /** Nivel de entrada 0..1 (actualizado ~12 veces por segundo). */
  readonly level: number
  readonly elapsedMs: number
  readonly start: () => Promise<void>
  /** Detiene y devuelve el audio grabado (o null si no había grabación). */
  readonly stop: () => Promise<Blob | null>
}

const LEVEL_INTERVAL_MS = 80
const MAX_RECORDING_MS = 30_000

/** Graba audio del micrófono con MediaRecorder (webm/opus) y mide el nivel con un AnalyserNode. */
export const useRecorder = (): Recorder => {
  const [status, setStatus] = useState<RecorderStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef(0)
  const chunksRef = useRef<Blob[]>([])
  const stopResolveRef = useRef<((b: Blob | null) => void) | null>(null)

  const cleanup = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => {
      t.stop()
    })
    streamRef.current = null
    void ctxRef.current?.close().catch(() => undefined)
    ctxRef.current = null
    recorderRef.current = null
    setLevel(0)
  }, [])

  useEffect(() => cleanup, [cleanup])

  const stop = useCallback((): Promise<Blob | null> => {
    const rec = recorderRef.current
    if (!rec || rec.state === "inactive") return Promise.resolve(null)
    return new Promise((resolve) => {
      stopResolveRef.current = resolve
      rec.stop()
    })
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("unavailable")
      setError("Este navegador no permite grabar audio.")
      return
    }
    setStatus("requesting")
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      streamRef.current = stream
      const mimeType = pickRecorderMime((t) => MediaRecorder.isTypeSupported(t))
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const blob = chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" }) : null
        cleanup()
        setStatus("idle")
        stopResolveRef.current?.(blob)
        stopResolveRef.current = null
      }
      recorderRef.current = rec

      // Medidor de nivel
      const AudioCtx = window.AudioContext
      if (AudioCtx) {
        const ctx = new AudioCtx()
        ctxRef.current = ctx
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 512
        ctx.createMediaStreamSource(stream).connect(analyser)
        const buf = new Uint8Array(analyser.fftSize)
        const startedAt = performance.now()
        let lastUpdate = 0
        const tick = (now: number) => {
          rafRef.current = requestAnimationFrame(tick)
          if (now - lastUpdate < LEVEL_INTERVAL_MS) return
          lastUpdate = now
          analyser.getByteTimeDomainData(buf)
          setLevel(rmsLevel(buf))
          const elapsed = now - startedAt
          setElapsedMs(elapsed)
          if (elapsed > MAX_RECORDING_MS && recorderRef.current?.state === "recording") recorderRef.current.stop()
        }
        rafRef.current = requestAnimationFrame(tick)
      }

      setElapsedMs(0)
      rec.start(250)
      setStatus("recording")
    } catch (err) {
      cleanup()
      const name = err instanceof DOMException ? err.name : ""
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("denied")
        setError("Permiso de micrófono denegado. Puedes escribir el mensaje en su lugar.")
      } else if (name === "NotFoundError") {
        setStatus("unavailable")
        setError("No se encontró ningún micrófono. Puedes escribir el mensaje en su lugar.")
      } else {
        setStatus("error")
        setError("No se pudo iniciar la grabación.")
      }
    }
  }, [cleanup])

  return { status, error, level, elapsedMs, start, stop }
}
