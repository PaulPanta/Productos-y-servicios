/**
 * Codificador WAV mínimo: PCM lineal de 16 bits, little-endian, cabecera RIFF de 44 bytes.
 * Las muestras float se recortan a [-1, 1] antes de cuantizar.
 */
export const encodeWav = (samples: Float32Array, sampleRate: number, channels = 1): Uint8Array<ArrayBuffer> => {
  const bytesPerSample = 2
  const dataSize = samples.length * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const ascii = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }
  ascii(0, "RIFF")
  view.setUint32(4, 36 + dataSize, true)
  ascii(8, "WAVE")
  ascii(12, "fmt ")
  view.setUint32(16, 16, true) // tamaño del bloque fmt
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channels * bytesPerSample, true) // byte rate
  view.setUint16(32, channels * bytesPerSample, true) // block align
  view.setUint16(34, 8 * bytesPerSample, true) // bits por muestra
  ascii(36, "data")
  view.setUint32(40, dataSize, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0))
    view.setInt16(offset, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true)
  }
  return new Uint8Array(buffer)
}

/** Duración en milisegundos de un buffer PCM mono. */
export const durationMs = (samples: number, sampleRate: number): number => Math.round((samples / sampleRate) * 1000)
