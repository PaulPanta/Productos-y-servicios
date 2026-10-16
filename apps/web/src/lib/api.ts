import type {
  AddSampleRequest,
  AlphabetEntry,
  ApiError,
  ClassifyHandRequest,
  ClassifyHandResponse,
  HealthResponse,
  LexiconEntry,
  RecognizeSequenceRequest,
  RecognizeSequenceResponse,
  SampleSummary,
  SignsToTextRequest,
  SignsToTextResponse,
  TextToSignsResponse,
  TranscribeResponse,
  WarmupResponse,
} from "@senas/shared"

export type { AlphabetEntry }

export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api"

/** Error tipado de la API: conserva el estado HTTP y el código `error` del contrato `ApiError`. */
export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = "ApiRequestError"
    this.status = status
    this.code = code
  }

  /** El servidor no respondió (red caída / backend apagado). */
  get isNetwork(): boolean {
    return this.status === 0
  }
}

const isApiError = (v: unknown): v is ApiError =>
  typeof v === "object" && v !== null && typeof (v as ApiError).error === "string" && typeof (v as ApiError).message === "string"

interface RequestOptions {
  readonly method?: "GET" | "POST" | "DELETE"
  readonly json?: unknown
  readonly body?: BodyInit
  readonly signal?: AbortSignal
  readonly accept?: "json" | "blob" | "none"
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", json, body, signal, accept = "json" } = options
  const headers: Record<string, string> = {}
  if (json !== undefined) headers["Content-Type"] = "application/json"
  if (accept === "json") headers.Accept = "application/json"

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err
    throw new ApiRequestError(0, "network_error", "No se pudo conectar con el servidor. ¿Está encendido el backend?")
  }

  if (!res.ok) {
    let code = `http_${res.status}`
    let message = `Error del servidor (${res.status})`
    try {
      const data: unknown = await res.json()
      if (isApiError(data)) {
        code = data.error
        message = data.message
      }
    } catch {
      // cuerpo vacío o no JSON
    }
    throw new ApiRequestError(res.status, code, message)
  }

  if (accept === "none" || res.status === 204) return undefined as T
  if (accept === "blob") return (await res.blob()) as T
  const raw = await res.text()
  if (!raw) return undefined as T
  try {
    return JSON.parse(raw) as T
  } catch {
    throw new ApiRequestError(res.status, "invalid_json", "La respuesta del servidor no es JSON válido.")
  }
}

/** Acepta `T[]` o `{ <key>: T[] }` para tolerar envolturas del backend. */
const asArray = <T>(data: unknown, ...keys: string[]): T[] => {
  if (Array.isArray(data)) return data as T[]
  if (typeof data === "object" && data !== null) {
    for (const k of keys) {
      const v = (data as Record<string, unknown>)[k]
      if (Array.isArray(v)) return v as T[]
    }
  }
  return []
}

export const api = {
  health: (signal?: AbortSignal) => request<HealthResponse>("/health", { signal }),

  lexicon: async (signal?: AbortSignal) =>
    asArray<LexiconEntry>(await request<unknown>("/signs/lexicon", { signal }), "entries", "lexicon", "signs"),

  alphabet: async (signal?: AbortSignal) =>
    asArray<AlphabetEntry>(await request<unknown>("/signs/alphabet", { signal }), "letters", "alphabet", "entries"),

  classify: (body: ClassifyHandRequest) => request<ClassifyHandResponse>("/signs/classify", { method: "POST", json: body }),

  recognize: (body: RecognizeSequenceRequest) => request<RecognizeSequenceResponse>("/signs/recognize", { method: "POST", json: body }),

  samples: async (signal?: AbortSignal) => asArray<SampleSummary>(await request<unknown>("/signs/samples", { signal }), "samples"),

  addSample: (body: AddSampleRequest) => request<unknown>("/signs/samples", { method: "POST", json: body }),

  deleteSample: (label: string) => request<unknown>(`/signs/samples/${encodeURIComponent(label)}`, { method: "DELETE", accept: "none" }),

  textToSigns: (text: string) => request<TextToSignsResponse>("/translate/text-to-signs", { method: "POST", json: { text } }),

  signsToText: (body: SignsToTextRequest) => request<SignsToTextResponse>("/translate/signs-to-text", { method: "POST", json: body }),

  transcribe: (audio: Blob) => {
    const form = new FormData()
    const ext = audio.type.includes("ogg") ? "ogg" : audio.type.includes("mp4") ? "m4a" : audio.type.includes("wav") ? "wav" : "webm"
    form.append("audio", audio, `grabacion.${ext}`)
    return request<TranscribeResponse>("/speech/transcribe", { method: "POST", body: form })
  },

  synthesize: (text: string) => request<Blob>("/speech/synthesize", { method: "POST", json: { text }, accept: "blob" }),

  warmup: () => request<WarmupResponse | undefined>("/speech/warmup", { method: "POST" }),
} as const

/** Mensaje legible en español para cualquier error. */
export const errorMessage = (err: unknown): string => {
  if (err instanceof ApiRequestError) return err.message
  if (err instanceof Error) return err.message
  return "Ocurrió un error inesperado."
}
