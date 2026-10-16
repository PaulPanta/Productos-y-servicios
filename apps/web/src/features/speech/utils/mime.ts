const CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"] as const

/** Primer tipo MIME de grabación soportado (webm/opus preferido). */
export const pickRecorderMime = (isSupported: (t: string) => boolean): string | undefined =>
  CANDIDATES.find((t) => {
    try {
      return isSupported(t)
    } catch {
      return false
    }
  })

/** Nivel RMS (0..1) de una ventana de muestras PCM de 8 bits centradas en 128. */
export const rmsLevel = (samples: ArrayLike<number>): number => {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i++) {
    const v = ((samples[i] ?? 128) - 128) / 128
    sum += v * v
  }
  // Escala perceptual: la voz normal ronda 0.05–0.2 RMS.
  return Math.min(1, Math.sqrt(sum / samples.length) * 4)
}
