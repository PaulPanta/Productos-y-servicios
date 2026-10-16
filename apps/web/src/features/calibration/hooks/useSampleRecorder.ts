import type { CaptureFrame } from "@senas/shared"
import { useCallback, useEffect, useRef, useState } from "react"
import type { FrameStore } from "../../camera"

export type SampleRecorderPhase = "idle" | "countdown" | "recording"

/** Graba frames del almacén durante `durationMs` tras una cuenta regresiva de 3 s. */
export const useSampleRecorder = (store: FrameStore, durationMs: number) => {
  const [phase, setPhase] = useState<SampleRecorderPhase>("idle")
  const [countdown, setCountdown] = useState(0)
  const [progress, setProgress] = useState(0)
  const [frames, setFrames] = useState<readonly CaptureFrame[] | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)

  useEffect(() => () => cancelRef.current?.(), [])

  const record = useCallback(() => {
    cancelRef.current?.()
    setFrames(null)
    setPhase("countdown")
    setCountdown(3)
    let n = 3
    const timers: ReturnType<typeof setTimeout>[] = []
    let unsubscribe: (() => void) | null = null
    let interval: ReturnType<typeof setInterval> | undefined

    const startRecording = () => {
      const buffer: CaptureFrame[] = []
      const start = performance.now()
      setPhase("recording")
      unsubscribe = store.subscribe((f) => {
        if (f && f.hands.length > 0) buffer.push(f)
      })
      interval = setInterval(() => setProgress(Math.min(1, (performance.now() - start) / durationMs)), 100)
      timers.push(
        setTimeout(() => {
          unsubscribe?.()
          clearInterval(interval)
          setProgress(1)
          setFrames(buffer)
          setPhase("idle")
        }, durationMs),
      )
    }

    const tick = () => {
      n -= 1
      if (n <= 0) startRecording()
      else {
        setCountdown(n)
        timers.push(setTimeout(tick, 1000))
      }
    }
    timers.push(setTimeout(tick, 1000))

    cancelRef.current = () => {
      timers.forEach(clearTimeout)
      clearInterval(interval)
      unsubscribe?.()
    }
  }, [store, durationMs])

  const reset = useCallback(() => {
    cancelRef.current?.()
    setFrames(null)
    setProgress(0)
    setPhase("idle")
  }, [])

  return { phase, countdown, progress, frames, record, reset }
}
