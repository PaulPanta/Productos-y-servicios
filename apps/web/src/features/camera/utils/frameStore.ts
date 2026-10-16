import type { CaptureFrame } from "@senas/shared"

export type FrameListener = (frame: CaptureFrame | null) => void

/** Almacén externo del último frame: lo escribe el bucle rAF, lo leen canvas y paneles sin re-render global. */
export interface FrameStore {
  readonly get: () => CaptureFrame | null
  readonly set: (frame: CaptureFrame | null) => void
  readonly subscribe: (listener: FrameListener) => () => void
}

export const createFrameStore = (): FrameStore => {
  let current: CaptureFrame | null = null
  const listeners = new Set<FrameListener>()
  return {
    get: () => current,
    set: (frame) => {
      current = frame
      for (const l of listeners) l(frame)
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
