import { ALPHABET, type HealthResponse, LEXICON, type LexiconEntry } from "@senas/shared"

export const HEALTH_READY: HealthResponse = {
  status: "ok",
  uptimeMs: 65_000,
  models: [
    { id: "knn", task: "sign-recognition", source: "plantillas", state: "ready", license: "MIT" },
    { id: "whisper", task: "speech-to-text", source: "onnx", state: "loading" },
    { id: "mms-tts", task: "text-to-speech", source: "onnx", state: "error", detail: "sin memoria" },
  ],
}

export const LEXICON_ENTRIES: LexiconEntry[] = LEXICON.map((s) => ({
  gloss: s.gloss,
  words: s.words,
  category: s.category,
  description: s.description,
  location: s.dominant.location,
  motion: s.dominant.motion,
  twoHanded: !!s.weak,
}))

export const ALPHABET_ENTRIES = ALPHABET.map((l) => ({ letter: l.letter, motion: l.motion }))
