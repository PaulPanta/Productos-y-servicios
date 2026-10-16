import type { Prediction } from "./classifier"
import type { CaptureFrame, HandObservation } from "./landmarks"
import type { SignCategory, SignLocation, SignMotion } from "./lexicon"
import type { SequenceAnalysis, SequenceCandidate } from "./sequence"

/** Contratos HTTP compartidos entre `apps/api` y `apps/web`. Prefijo: /api */

export interface HealthResponse {
  readonly status: "ok"
  readonly uptimeMs: number
  readonly models: readonly ModelStatus[]
}

export interface ModelStatus {
  readonly id: string
  readonly task: "sign-recognition" | "speech-to-text" | "text-to-speech"
  readonly source: string
  readonly state: "idle" | "loading" | "ready" | "error"
  readonly detail?: string
  /** Licencia del modelo (p. ej. MIT, CC-BY-NC-4.0). */
  readonly license?: string
}

/** POST /api/speech/warmup → 202 */
export interface WarmupResponse {
  readonly status: "accepted"
  readonly models: readonly ModelStatus[]
}

// --- Señas → texto -------------------------------------------------------

/** POST /api/signs/classify — clasifica una sola mano (deletreo estático, tiempo real). */
export interface ClassifyHandRequest {
  readonly hand: HandObservation
}
export interface ClassifyHandResponse {
  readonly label: string | null
  readonly confidence: number
  readonly topK: readonly Prediction[]
  readonly features: readonly number[]
}

/** POST /api/signs/recognize — reconoce una seña completa a partir de una secuencia de frames. */
export interface RecognizeSequenceRequest {
  readonly frames: readonly CaptureFrame[]
}
export interface RecognizeSequenceResponse {
  readonly analysis: SequenceAnalysis
  readonly best: SequenceCandidate | null
  readonly candidates: readonly SequenceCandidate[]
}

/** POST /api/signs/samples — guarda una muestra de calibración de la persona usuaria. */
export interface AddSampleRequest {
  readonly label: string
  readonly kind: "letter" | "word"
  readonly frames: readonly CaptureFrame[]
}
export interface SampleSummary {
  readonly label: string
  readonly kind: "letter" | "word"
  readonly count: number
}

/** POST /api/translate/signs-to-text — compone una oración a partir de glosas/letras. */
export interface SignsToTextRequest {
  readonly tokens: readonly { readonly kind: "letter" | "word"; readonly label: string }[]
}
export interface SignsToTextResponse {
  readonly text: string
}

// --- Texto / voz → señas -------------------------------------------------

/** POST /api/translate/text-to-signs */
export interface TextToSignsRequest {
  readonly text: string
}

export type SignToken =
  | { readonly type: "sign"; readonly word: string; readonly gloss: string }
  | { readonly type: "fingerspell"; readonly word: string; readonly letters: readonly string[] }

export interface TextToSignsResponse {
  readonly text: string
  readonly normalized: string
  readonly tokens: readonly SignToken[]
}

/** GET /api/signs/alphabet */
export interface AlphabetEntry {
  readonly letter: string
  readonly motion: import("./alphabet").LetterMotion
}
export type AlphabetResponse = readonly AlphabetEntry[]

/** GET /api/signs/lexicon */
export interface LexiconEntry {
  readonly gloss: string
  readonly words: readonly string[]
  readonly category: SignCategory
  readonly description: string
  readonly location: SignLocation
  readonly motion: SignMotion
  readonly twoHanded: boolean
}

/** POST /api/speech/transcribe (multipart: audio) */
export interface TranscribeResponse {
  readonly text: string
  readonly language: "es"
  readonly durationMs: number
  readonly model: string
}

/** POST /api/speech/synthesize { text } → audio/wav */
export interface SynthesizeRequest {
  readonly text: string
}

export interface ApiError {
  readonly error: string
  readonly message: string
}
