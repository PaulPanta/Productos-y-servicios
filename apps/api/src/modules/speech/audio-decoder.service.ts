import { Context, Effect, Layer } from "effect"
import { AppConfig } from "../../shared/config"
import { UnrecognizableInputError } from "../../shared/errors"

export const STT_SAMPLE_RATE = 16_000

export interface AudioDecoderShape {
  /** Decodifica cualquier formato soportado por ffmpeg a PCM float32 mono de 16 kHz. */
  readonly decode: (bytes: Uint8Array) => Effect.Effect<Float32Array, UnrecognizableInputError>
}

const DECODE_ERROR = "No se pudo decodificar el audio. Formatos admitidos: webm, ogg, wav, mp3."

/** Ejecuta ffmpeg: audio por stdin → f32le mono 16 kHz por stdout. */
export const decodeWithFfmpeg = (ffmpegPath: string, bytes: Uint8Array) =>
  Effect.tryPromise({
    try: async (signal) => {
      const proc = Bun.spawn(
        [
          ffmpegPath,
          "-hide_banner",
          "-loglevel",
          "error",
          "-i",
          "pipe:0",
          "-vn",
          "-f",
          "f32le",
          "-acodec",
          "pcm_f32le",
          "-ac",
          "1",
          "-ar",
          String(STT_SAMPLE_RATE),
          "pipe:1",
        ],
        { stdin: "pipe", stdout: "pipe", stderr: "pipe", signal },
      )
      // stdin se escribe en paralelo a la lectura de stdout para no bloquear el pipe.
      const writing = (async () => {
        proc.stdin.write(bytes)
        await proc.stdin.end()
      })().catch(() => undefined)
      const [out, err, code] = await Promise.all([
        new Response(proc.stdout).arrayBuffer(),
        new Response(proc.stderr).text(),
        proc.exited,
        writing,
      ])
      if (code !== 0) throw new Error(`ffmpeg terminó con código ${code}: ${err.trim()}`)
      const usable = out.byteLength - (out.byteLength % 4)
      return new Float32Array(out.slice(0, usable))
    },
    catch: () => new UnrecognizableInputError({ message: DECODE_ERROR }),
  }).pipe(Effect.timeoutFail({ duration: "60 seconds", onTimeout: () => new UnrecognizableInputError({ message: DECODE_ERROR }) }))

export class AudioDecoder extends Context.Tag("@senas/api/AudioDecoder")<AudioDecoder, AudioDecoderShape>() {
  static readonly Live = Layer.effect(
    AudioDecoder,
    Effect.map(AppConfig, ({ ffmpegPath }) => ({ decode: (bytes: Uint8Array) => decodeWithFfmpeg(ffmpegPath, bytes) })),
  )
}
