import type { CaptureFrame, HandObservation } from "@senas/shared"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ApiRequestError, api } from "../../../lib/api"
import { queryKeys } from "../../../lib/queryKeys"
import { recognizeSegmentLocally } from "../utils/localRecognition"
import { dominantHand, downsampleFrames } from "../utils/segmentation"
import { predictLetter, vectorizeHand } from "../utils/vectorize"

export interface Candidate {
  readonly kind: "letter" | "word"
  readonly label: string
  readonly score: number
}

export interface RecognitionOutcome {
  readonly best: Candidate | null
  readonly candidates: readonly Candidate[]
  readonly source: "server" | "local"
  readonly frames: number
}

const localFromHand = (hand: HandObservation | undefined, frames: number): RecognitionOutcome => {
  const v = hand ? vectorizeHand(hand) : null
  if (!v) return { best: null, candidates: [], source: "local", frames }
  const res = predictLetter(v.features)
  const candidates = res.topK.slice(0, 3).map((p) => ({ kind: "letter" as const, label: p.label, score: p.score }))
  return {
    best: res.label ? { kind: "letter", label: res.label, score: res.confidence } : null,
    candidates,
    source: "local",
    frames,
  }
}

const isOffline = (err: unknown) => err instanceof ApiRequestError && (err.isNetwork || err.status >= 500)

/**
 * Reconoce un segmento completo (POST /signs/recognize). Si el servidor no responde, se reconoce en el
 * navegador con el mismo reconocedor (letras y palabras); solo si eso no es posible se clasifica la
 * última mano como letra.
 */
export const useRecognizeSegment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (frames: readonly CaptureFrame[]): Promise<RecognitionOutcome> => {
      const payload = downsampleFrames(frames, 60)
      try {
        const res = await api.recognize({ frames: payload })
        return { best: res.best, candidates: res.candidates.slice(0, 4), source: "server", frames: payload.length }
      } catch (err) {
        if (!isOffline(err)) throw err
        const local = recognizeSegmentLocally(payload)
        if (local) return { best: local.best, candidates: local.candidates.slice(0, 4), source: "local", frames: payload.length }
        const last = [...frames].reverse().find((f) => f.hands.length > 0)
        return localFromHand(last ? dominantHand(last) : undefined, payload.length)
      }
    },
    // El reconocedor del servidor se inicializa al primer uso: refresca el estado de modelos.
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.health() }),
  })
}

/** Captura manual de una letra (POST /signs/classify) con respaldo local. */
export const useClassifyHand = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (hand: HandObservation): Promise<RecognitionOutcome> => {
      try {
        const res = await api.classify({ hand })
        return {
          best: res.label ? { kind: "letter", label: res.label, score: res.confidence } : null,
          candidates: res.topK.slice(0, 3).map((p) => ({ kind: "letter" as const, label: p.label, score: p.score })),
          source: "server",
          frames: 1,
        }
      } catch (err) {
        if (!isOffline(err)) throw err
        return localFromHand(hand, 1)
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.health() }),
  })
}
