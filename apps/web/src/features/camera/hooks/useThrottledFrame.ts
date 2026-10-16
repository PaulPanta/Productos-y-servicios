import type { CaptureFrame } from "@senas/shared"
import { useEffect, useState } from "react"
import type { FrameStore } from "../utils/frameStore"
import { createThrottle } from "../utils/throttle"

/** Suscribe un componente al almacén de frames con un límite de actualizaciones por segundo. */
export const useThrottledFrame = (store: FrameStore, intervalMs = 150): CaptureFrame | null => {
  const [frame, setFrame] = useState<CaptureFrame | null>(store.get)
  useEffect(() => {
    const throttled = createThrottle(setFrame, intervalMs)
    const unsubscribe = store.subscribe(throttled.call)
    return () => {
      throttled.cancel()
      unsubscribe()
    }
  }, [store, intervalMs])
  return frame
}
