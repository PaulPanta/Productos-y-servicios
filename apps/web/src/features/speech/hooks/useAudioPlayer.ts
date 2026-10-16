import { useCallback, useEffect, useRef, useState } from "react"

export interface AudioPlayer {
  readonly playingUrl: string | null
  /** Devuelve false si el navegador bloqueó la reproducción automática. */
  readonly play: (url: string) => Promise<boolean>
  readonly stop: () => void
}

/** Reproductor de audio único (detiene el anterior antes de reproducir otro). */
export const useAudioPlayer = (): AudioPlayer => {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playingUrl, setPlayingUrl] = useState<string | null>(null)

  const stop = useCallback(() => {
    const a = audioRef.current
    if (a) {
      a.pause()
      a.currentTime = 0
    }
    setPlayingUrl(null)
  }, [])

  const play = useCallback(async (url: string) => {
    audioRef.current ??= new Audio()
    const a = audioRef.current
    a.pause()
    a.src = url
    a.onended = () => setPlayingUrl(null)
    a.onerror = () => setPlayingUrl(null)
    try {
      await a.play()
      setPlayingUrl(url)
      return true
    } catch {
      setPlayingUrl(null)
      return false
    }
  }, [])

  useEffect(() => () => audioRef.current?.pause(), [])

  return { playingUrl, play, stop }
}
