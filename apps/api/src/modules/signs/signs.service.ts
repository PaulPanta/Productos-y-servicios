import {
  type AddSampleRequest,
  ALPHABET,
  type CaptureFrame,
  type ClassifyHandResponse,
  classify,
  extractFeatures,
  type FeatureSample,
  type HandObservation,
  isValidHand,
  LEXICON,
  type LetterMotion,
  type LexiconEntry,
  letterTemplates,
  type RecognizeSequenceResponse,
  recognizeSequence,
  type SampleSummary,
  shapeTemplates,
} from "@senas/shared"
import { Context, Effect, Layer } from "effect"
import { type NotFoundError, type StorageError, UnrecognizableInputError, ValidationError } from "../../shared/errors"
import { SampleStore } from "./sample-store.service"

export interface AlphabetEntry {
  readonly letter: string
  readonly motion: LetterMotion
}

export const MAX_LABEL_LENGTH = 40
export const MAX_SAMPLE_FRAMES = 300

export interface SignsServiceShape {
  readonly lexicon: Effect.Effect<readonly LexiconEntry[]>
  readonly alphabet: Effect.Effect<readonly AlphabetEntry[]>
  readonly classifyHand: (hand: HandObservation) => Effect.Effect<ClassifyHandResponse, ValidationError>
  readonly recognize: (frames: readonly CaptureFrame[]) => Effect.Effect<RecognizeSequenceResponse, UnrecognizableInputError>
  readonly listSamples: Effect.Effect<readonly SampleSummary[]>
  readonly addSample: (request: AddSampleRequest) => Effect.Effect<SampleSummary, ValidationError | UnrecognizableInputError | StorageError>
  readonly deleteSample: (label: string) => Effect.Effect<void, ValidationError | NotFoundError | StorageError>
}

export const LEXICON_ENTRIES: readonly LexiconEntry[] = LEXICON.map((s) => ({
  gloss: s.gloss,
  words: s.words,
  category: s.category,
  description: s.description,
  location: s.dominant.location,
  motion: s.dominant.motion,
  twoHanded: s.weak !== undefined,
}))

export const ALPHABET_ENTRIES: readonly AlphabetEntry[] = ALPHABET.map((l) => ({ letter: l.letter, motion: l.motion }))

/** Etiquetas en mayúsculas sin espacios sobrantes (convención de glosas/letras). */
export const normalizeLabel = (label: string): string => label.trim().replace(/\s+/g, " ").toUpperCase()

/** Elimina manos inválidas y frames sin manos. */
export const sanitizeFrames = (frames: readonly CaptureFrame[]): CaptureFrame[] =>
  frames.map((f) => ({ ...f, hands: f.hands.filter((h) => isValidHand(h.landmarks)) })).filter((f) => f.hands.length > 0)

/** Mano dominante por frame: la lateralidad más frecuente de la secuencia. */
export const dominantHands = (frames: readonly CaptureFrame[]): HandObservation[] => {
  let right = 0
  let left = 0
  for (const f of frames) for (const h of f.hands) h.handedness === "Right" ? right++ : left++
  const side = right >= left ? "Right" : "Left"
  return frames.flatMap((f) => {
    const hand = f.hands.find((h) => h.handedness === side) ?? f.hands[0]
    return hand ? [hand] : []
  })
}

const NO_HANDS = "No se detectaron manos válidas en la secuencia."

/** Servicio de reconocimiento de señas: plantillas paramétricas LSP + muestras de calibración. */
export class SignsService extends Context.Tag("@senas/api/SignsService")<SignsService, SignsServiceShape>() {
  static readonly Live = Layer.effect(
    SignsService,
    Effect.gen(function* () {
      const store = yield* SampleStore
      // Las plantillas sintéticas se calculan una sola vez al construir la capa.
      const letters = letterTemplates()
      const shapes = shapeTemplates()

      const service: SignsServiceShape = {
        lexicon: Effect.succeed(LEXICON_ENTRIES),
        alphabet: Effect.succeed(ALPHABET_ENTRIES),

        classifyHand: (hand) =>
          Effect.gen(function* () {
            if (!isValidHand(hand.landmarks)) {
              return yield* new ValidationError({
                message: "La mano debe tener exactamente 21 puntos (landmarks) con coordenadas numéricas finitas.",
              })
            }
            const features = extractFeatures(hand.landmarks)
            const user = yield* store.letterSamples
            const result = classify(features, user.length ? [...letters, ...user] : letters)
            return { label: result.label, confidence: result.confidence, topK: result.topK.slice(0, 5), features }
          }),

        recognize: (frames) =>
          Effect.gen(function* () {
            if (frames.length === 0) return yield* new UnrecognizableInputError({ message: "La secuencia no contiene frames." })
            const clean = sanitizeFrames(frames)
            if (clean.length === 0) return yield* new UnrecognizableInputError({ message: NO_HANDS })
            const userSequences = yield* store.sequences
            const result = recognizeSequence(clean, { shapeSamples: shapes, userSequences })
            return { analysis: result.analysis, best: result.best, candidates: result.candidates }
          }),

        listSamples: store.summaries,

        addSample: (request) =>
          Effect.gen(function* () {
            const label = normalizeLabel(request.label)
            if (label.length === 0 || label.length > MAX_LABEL_LENGTH) {
              return yield* new ValidationError({ message: `La etiqueta debe tener entre 1 y ${MAX_LABEL_LENGTH} caracteres.` })
            }
            if (request.frames.length > MAX_SAMPLE_FRAMES) {
              return yield* new ValidationError({ message: `Una muestra admite como máximo ${MAX_SAMPLE_FRAMES} frames.` })
            }
            const hands = dominantHands(sanitizeFrames(request.frames))
            if (hands.length === 0) return yield* new UnrecognizableInputError({ message: NO_HANDS })
            const features = hands.map((h) => extractFeatures(h.landmarks))
            const letterFeatures: FeatureSample[] =
              request.kind === "letter" ? features.map((f) => ({ label, features: f, source: "user" as const })) : []
            return yield* store.add({ label, kind: request.kind, features }, letterFeatures)
          }),

        deleteSample: (rawLabel) =>
          Effect.gen(function* () {
            const label = normalizeLabel(rawLabel)
            if (label.length === 0) return yield* new ValidationError({ message: "La etiqueta no puede estar vacía." })
            yield* store.remove(label)
          }),
      }
      return service
    }),
  )
}
