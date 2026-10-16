import {
  ALL_SHAPES,
  getLetter,
  getSign,
  type HandRotation,
  type LexiconSign,
  type SignToken,
  spellWord,
  synthesizeHandFrame,
  type Vec3,
} from "@senas/shared"
import { type AvatarLocation, locationDepth, locationTarget, locationTilt, type Side } from "./body"
import { easeInOut, lerp, lerpPoint, type Point } from "./math"
import { type AvatarMotion, motionOffset } from "./motion"

/** Configuración de una mano durante un segmento. */
export interface HandKey {
  readonly shape: string
  readonly location: AvatarLocation
  readonly motion: AvatarMotion
  readonly rotation?: HandRotation
}

export type SegmentKind = "sign" | "letter" | "rest"

export interface TimelineSegment {
  readonly kind: SegmentKind
  /** Glosa (seña) o letra. */
  readonly label: string
  /** Palabra en español de la que proviene. */
  readonly word: string
  /** Índice del token de origen (-1 para reposo). */
  readonly tokenIndex: number
  /** Índice de la letra dentro de la palabra deletreada. */
  readonly letterIndex?: number
  /** Inicio y fin de la fase de ejecución (ms). La transición previa ocupa [prevEnd, start). */
  readonly start: number
  readonly end: number
  readonly dominant: HandKey
  readonly weak: HandKey | null
}

export interface Timeline {
  readonly segments: readonly TimelineSegment[]
  readonly duration: number
  readonly tokenCount: number
}

export interface TimelineOptions {
  /** Duración de cada letra deletreada (transición + ejecución). */
  readonly letterMs?: number
  /** Parte de `letterMs` usada para transicionar hacia la letra. */
  readonly letterTransitionMs?: number
  /** Transición hacia cada seña de palabra. */
  readonly signTransitionMs?: number
  /** Pausa extra entre palabras deletreadas y señas. */
  readonly wordGapMs?: number
  readonly introMs?: number
  readonly outroMs?: number
  /** Duración mínima de transición por píxel recorrido. */
  readonly msPerPx?: number
  readonly lookupSign?: (gloss: string) => LexiconSign | undefined
}

const DEFAULTS = {
  letterMs: 450,
  letterTransitionMs: 130,
  signTransitionMs: 260,
  wordGapMs: 140,
  introMs: 250,
  outroMs: 450,
  msPerPx: 1.3,
} as const

export const REST_KEY: HandKey = { shape: "FLAT", location: "rest", motion: "none" }

/** Construye la línea de tiempo de animación a partir de los tokens de traducción. */
export const buildTimeline = (tokens: readonly SignToken[], options: TimelineOptions = {}): Timeline => {
  const o = { ...DEFAULTS, ...options }
  const lookup = options.lookupSign ?? getSign
  const segments: TimelineSegment[] = []
  let t = 0

  const push = (seg: Omit<TimelineSegment, "start" | "end">, transition: number, hold: number) => {
    // Las transiciones largas (p. ej. de la cintura a la frente) duran más para no ser bruscas.
    const prev = segments.at(-1)
    const travel = prev
      ? Math.hypot(
          locationTarget(prev.dominant.location, "dominant").x - locationTarget(seg.dominant.location, "dominant").x,
          locationTarget(prev.dominant.location, "dominant").y - locationTarget(seg.dominant.location, "dominant").y,
        )
      : 0
    const start = t + Math.max(transition, travel * o.msPerPx)
    const end = start + hold
    segments.push({ ...seg, start, end })
    t = end
  }

  push({ kind: "rest", label: "", word: "", tokenIndex: -1, dominant: REST_KEY, weak: null }, 0, o.introMs)

  const spell = (word: string, letters: readonly string[], tokenIndex: number) => {
    letters.forEach((l, letterIndex) => {
      const letter = getLetter(l)
      if (!letter) return
      const extraGap = letterIndex === 0 ? o.wordGapMs : 0
      push(
        {
          kind: "letter",
          label: letter.letter,
          word,
          tokenIndex,
          letterIndex,
          dominant: { shape: letter.shape.id, location: "fingerspell", motion: letter.motion },
          weak: null,
        },
        o.letterTransitionMs + extraGap,
        o.letterMs - o.letterTransitionMs,
      )
    })
  }

  tokens.forEach((token, tokenIndex) => {
    if (token.type === "fingerspell") {
      spell(token.word, token.letters, tokenIndex)
      return
    }
    const sign = lookup(token.gloss)
    if (!sign) {
      // Glosa desconocida para el avatar: se deletrea la palabra.
      spell(token.word, spellWord(token.word), tokenIndex)
      return
    }
    push(
      {
        kind: "sign",
        label: sign.gloss,
        word: token.word,
        tokenIndex,
        dominant: { ...sign.dominant },
        weak: sign.weak ? { ...sign.weak } : null,
      },
      o.signTransitionMs + o.wordGapMs,
      sign.durationMs,
    )
  })

  push({ kind: "rest", label: "", word: "", tokenIndex: -1, dominant: REST_KEY, weak: null }, o.signTransitionMs, o.outroMs)

  return { segments, duration: t, tokenCount: tokens.length }
}

// ---------------------------------------------------------------------------
// Muestreo
// ---------------------------------------------------------------------------

/** Pose de una mano lista para proyectar. */
export interface HandPose {
  /** 21 puntos en el marco de la mano, ya rotados. */
  readonly points: readonly Vec3[]
  /** Centro de la mano en el SVG. */
  readonly center: Point
  /** Factor de escala (profundidad aparente). */
  readonly scale: number
  /** Distancia de la mano frente al cuerpo (px), usada por el IK del brazo. */
  readonly depth: number
}

export interface AvatarCaption {
  readonly kind: "sign" | "letter"
  readonly label: string
  readonly word: string
  readonly tokenIndex: number
  readonly letterIndex?: number
}

export interface AvatarFrame {
  readonly dominant: HandPose
  readonly weak: HandPose
  readonly caption: AvatarCaption | null
  /** Índice del segmento activo (o al que se está transicionando). */
  readonly segmentIndex: number
  /** 0..1 */
  readonly progress: number
}

const shapePoints = (shapeId: string, rotation: HandRotation): Vec3[] => {
  const shape = ALL_SHAPES[shapeId] ?? ALL_SHAPES.FLAT
  if (!shape) return []
  return synthesizeHandFrame(shape, rotation)
}

/** Pose de una mano para una configuración y fase de movimiento (0..1). */
export const keyPose = (key: HandKey, phase: number, side: Side): HandPose => {
  const m = motionOffset(key.motion, phase)
  const mirror = side === "weak" ? -1 : 1
  const target = locationTarget(key.location, side)
  const rotation: HandRotation = {
    tilt: (key.rotation?.tilt ?? 0) + locationTilt(key.location) + m.tilt,
    pitch: key.rotation?.pitch ?? 0,
    roll: (key.rotation?.roll ?? 0) + m.roll,
  }
  return {
    points: shapePoints(key.shape, rotation),
    center: { x: target.x + m.dx * mirror, y: target.y + m.dy },
    scale: 1 + m.ds,
    depth: locationDepth(key.location) + m.ds * 120,
  }
}

export const lerpPose = (a: HandPose, b: HandPose, t: number): HandPose => ({
  points: a.points.map((p, i) => {
    const q = b.points[i] ?? p
    return { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), z: lerp(p.z, q.z, t) }
  }),
  center: lerpPoint(a.center, b.center, t),
  scale: lerp(a.scale, b.scale, t),
  depth: lerp(a.depth, b.depth, t),
})

const captionOf = (seg: TimelineSegment | undefined): AvatarCaption | null =>
  seg && seg.kind !== "rest"
    ? { kind: seg.kind, label: seg.label, word: seg.word, tokenIndex: seg.tokenIndex, letterIndex: seg.letterIndex }
    : null

const weakKey = (seg: TimelineSegment): HandKey => seg.weak ?? REST_KEY

/** Busca el segmento activo en `t` (o el siguiente si `t` cae en una transición). */
export const findSegmentIndex = (timeline: Timeline, t: number): number => {
  const segs = timeline.segments
  let lo = 0
  let hi = segs.length - 1
  // primer segmento cuyo `end` > t
  let ans = segs.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const seg = segs[mid]
    if (seg && seg.end > t) {
      ans = mid
      hi = mid - 1
    } else lo = mid + 1
  }
  return ans
}

/** Muestra la línea de tiempo en el instante `t` (ms): poses de ambas manos + subtítulo. */
export const sampleTimeline = (timeline: Timeline, tMs: number): AvatarFrame => {
  const segs = timeline.segments
  const t = Math.min(Math.max(0, tMs), timeline.duration)
  const index = findSegmentIndex(timeline, t)
  const seg = segs[index]
  const progress = timeline.duration > 0 ? t / timeline.duration : 0
  if (!seg) {
    const rest = keyPose(REST_KEY, 0, "dominant")
    return { dominant: rest, weak: keyPose(REST_KEY, 0, "weak"), caption: null, segmentIndex: 0, progress }
  }

  if (t >= seg.start || index === 0) {
    const span = seg.end - seg.start
    const phase = span > 0 ? (t - seg.start) / span : 1
    return {
      dominant: keyPose(seg.dominant, phase, "dominant"),
      weak: keyPose(weakKey(seg), seg.weak ? phase : 0, "weak"),
      caption: captionOf(seg),
      segmentIndex: index,
      progress,
    }
  }

  // Transición desde el final del segmento anterior hacia el inicio de este.
  const prev = segs[index - 1] ?? seg
  const span = seg.start - prev.end
  const u = easeInOut(span > 0 ? (t - prev.end) / span : 1)
  return {
    dominant: lerpPose(keyPose(prev.dominant, 1, "dominant"), keyPose(seg.dominant, 0, "dominant"), u),
    weak: lerpPose(keyPose(weakKey(prev), prev.weak ? 1 : 0, "weak"), keyPose(weakKey(seg), 0, "weak"), u),
    caption: captionOf(seg),
    segmentIndex: index,
    progress,
  }
}
