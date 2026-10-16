import type { ClassificationResult, HandObservation } from "@senas/shared"
import { useMemo } from "react"
import { type FrameStore, useThrottledFrame } from "../../camera"
import { dominantHand } from "../utils/segmentation"
import { type HandVector, predictLetter, vectorizeHand } from "../utils/vectorize"

export interface LiveVector {
  readonly hand: HandObservation | null
  readonly vector: HandVector | null
  readonly prediction: ClassificationResult | null
}

/** Vector + predicción de letra de la mano dominante, a ~8 fps. */
export const useLiveVector = (store: FrameStore, intervalMs = 120): LiveVector => {
  const frame = useThrottledFrame(store, intervalMs)
  return useMemo(() => {
    const hand = frame ? (dominantHand(frame) ?? null) : null
    const vector = hand ? vectorizeHand(hand) : null
    const prediction = vector ? predictLetter(vector.features) : null
    return { hand, vector, prediction }
  }, [frame])
}
