import { useEffect, useMemo, useRef, useState } from "react"
import { type AvatarFrame, sampleTimeline, type Timeline } from "../utils/timeline"

export interface AvatarPlayback {
  readonly frame: AvatarFrame
  readonly timeMs: number
  readonly playing: boolean
  readonly finished: boolean
  readonly play: () => void
  readonly pause: () => void
  readonly replay: () => void
}

/**
 * Reproduce una línea de tiempo con requestAnimationFrame. Para reiniciar con otra línea de tiempo,
 * monta el componente con otra `key` (evita sincronizar estado en efectos).
 */
export const useAvatarPlayback = (timeline: Timeline, options: { speed: number; autoPlay: boolean }): AvatarPlayback => {
  const [timeMs, setTimeMs] = useState(0)
  const [playing, setPlaying] = useState(options.autoPlay && timeline.tokenCount > 0)
  const timeRef = useRef(0)
  const speedRef = useRef(options.speed)

  useEffect(() => {
    speedRef.current = options.speed
  }, [options.speed])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      // Tope alto: con frames lentos (p. ej. WebGL por software) el reloj no debe ir en cámara lenta.
      const dt = Math.min(250, now - last)
      last = now
      const next = Math.min(timeline.duration, timeRef.current + dt * speedRef.current)
      timeRef.current = next
      setTimeMs(next)
      if (next >= timeline.duration) setPlaying(false)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, timeline])

  const frame = useMemo(() => sampleTimeline(timeline, timeMs), [timeline, timeMs])
  const finished = timeMs >= timeline.duration && timeline.tokenCount > 0

  const seek = (t: number) => {
    timeRef.current = t
    setTimeMs(t)
  }

  return {
    frame,
    timeMs,
    playing,
    finished,
    play: () => {
      if (timeRef.current >= timeline.duration) seek(0)
      setPlaying(true)
    },
    pause: () => setPlaying(false),
    replay: () => {
      seek(0)
      setPlaying(true)
    },
  }
}
