import type { CaptureFrame } from "@senas/shared"
import { useEffect, useRef, useState } from "react"
import type { FrameStore } from "../../camera"
import {
  DEFAULT_SEGMENTER_CONFIG,
  initialSegmenterState,
  type SegmentEndReason,
  type SegmenterConfig,
  type SegmenterPhase,
  stepSegmenter,
} from "../utils/segmentation"

interface UseSegmenterOptions {
  readonly enabled: boolean
  readonly onSegment: (frames: readonly CaptureFrame[], reason: SegmentEndReason) => void
  readonly config?: SegmenterConfig
}

/** Aplica la segmentación pura sobre el flujo de frames; sólo re-renderiza al cambiar de fase. */
export const useSegmenter = (store: FrameStore, { enabled, onSegment, config = DEFAULT_SEGMENTER_CONFIG }: UseSegmenterOptions) => {
  const [phase, setPhase] = useState<SegmenterPhase>("idle")
  const onSegmentRef = useRef(onSegment)

  useEffect(() => {
    onSegmentRef.current = onSegment
  }, [onSegment])

  useEffect(() => {
    if (!enabled) return
    let state = initialSegmenterState
    const unsubscribe = store.subscribe((frame) => {
      if (!frame) return
      const res = stepSegmenter(state, frame, config)
      if (res.state.phase !== state.phase) setPhase(res.state.phase)
      state = res.state
      if (res.segment && res.reason) onSegmentRef.current(res.segment, res.reason)
    })
    return () => {
      unsubscribe()
      setPhase("idle")
    }
  }, [enabled, store, config])

  return { phase: enabled ? phase : ("idle" as const) }
}
