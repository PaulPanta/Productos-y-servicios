import type { HandRotation } from "@senas/shared"
import type { AvatarLocation } from "../utils/body"
import { easeInOut } from "../utils/math"
import { motionOffset } from "../utils/motion"
import { findSegmentIndex, type HandKey, REST_KEY, type Timeline, type TimelineSegment } from "../utils/timeline"

/**
 * Muestreo de la MISMA línea de tiempo del avatar 2D (`buildTimeline`) para el avatar 3D.
 * En lugar de puntos proyectados devuelve, por mano, las claves (configuración, ubicación, giro y
 * desplazamiento del movimiento) con su peso, para que el render 3D resuelva IK por clave y
 * mezcle las rotaciones (slerp) durante las transiciones.
 */

/** Desplazamiento del movimiento convertido a ejes del cuerpo (px del SVG; x = hacia la izquierda del avatar). */
export interface MotionOffset3D {
  /** +x: hacia la izquierda del avatar (derecha de quien observa). */
  readonly x: number
  /** +y: arriba. */
  readonly y: number
  /** +z: hacia quien observa. */
  readonly z: number
}

export interface HandKey3D {
  readonly shape: string
  readonly location: AvatarLocation
  /** Rotación extra (léxico + movimiento), en grados. */
  readonly rotation: Required<HandRotation>
  readonly offset: MotionOffset3D
}

export interface WeightedKey {
  readonly key: HandKey3D
  readonly weight: number
}

/** Rasgos no manuales (pesos 0..1 de expresiones y giro de cabeza en radianes). */
export interface NonManual {
  readonly happy: number
  readonly sad: number
  readonly surprised: number
  readonly aa: number
  readonly oh: number
  readonly ih: number
  readonly ee: number
  readonly ou: number
  /** Inclinación lateral de la cabeza (rad, +z). */
  readonly headTilt: number
  /** Cabeceo (rad, negativo = mirar hacia arriba). */
  readonly headPitch: number
}

export interface Frame3D {
  readonly dominant: readonly WeightedKey[]
  readonly weak: readonly WeightedKey[]
  readonly face: NonManual
  readonly segmentIndex: number
}

export type Hand3DSide = "dominant" | "weak"

const NEUTRAL_FACE: NonManual = { happy: 0, sad: 0, surprised: 0, aa: 0, oh: 0, ih: 0, ee: 0, ou: 0, headTilt: 0, headPitch: 0 }

/** Profundidad (px) equivalente a `ds = 1` en el avatar 2D (ver `keyPose`). */
const DEPTH_PER_DS = 120

/** Clave 3D de una mano para una fase del movimiento (0..1). La mano débil refleja el eje x. */
export const handKey3D = (key: HandKey, phase: number, side: Hand3DSide): HandKey3D => {
  const m = motionOffset(key.motion, phase)
  const mirror = side === "weak" ? -1 : 1
  return {
    shape: key.shape,
    location: key.location,
    rotation: {
      tilt: (key.rotation?.tilt ?? 0) + m.tilt,
      pitch: key.rotation?.pitch ?? 0,
      roll: (key.rotation?.roll ?? 0) + m.roll,
    },
    // En el SVG, x crece hacia la derecha de quien observa (= izquierda del avatar) e y hacia abajo.
    offset: { x: m.dx * mirror, y: -m.dy, z: m.ds * DEPTH_PER_DS },
  }
}

const QUESTION_GLOSSES = new Set(["QUE", "COMO", "DONDE", "CUANDO"])
const HAPPY_GLOSSES = new Set(["HOLA", "ADIOS", "BUENOS-DIAS", "BUENAS-NOCHES", "GRACIAS", "DE-NADA", "FELIZ", "AMOR", "AMIGO", "BIEN"])
const SAD_GLOSSES = new Set(["TRISTE", "PERDON", "MAL"])

const VOWEL_MOUTH: Readonly<Record<string, Partial<NonManual>>> = {
  A: { aa: 0.55 },
  E: { ee: 0.5 },
  I: { ih: 0.5 },
  O: { oh: 0.55 },
  U: { ou: 0.5 },
}

/** Expresión facial y de cabeza para un segmento en una fase (0..1). */
export const nonManualFor = (seg: TimelineSegment | undefined, phase: number): NonManual => {
  if (!seg || seg.kind === "rest") return NEUTRAL_FACE
  const p = Math.min(1, Math.max(0, phase))
  if (seg.kind === "letter") {
    // Vocales: forma de la boca de la vocal; consonantes: boca casi cerrada.
    const vowel = VOWEL_MOUTH[seg.label]
    const env = Math.sin(Math.PI * p)
    return {
      ...NEUTRAL_FACE,
      aa: (vowel?.aa ?? 0.08) * env,
      ee: (vowel?.ee ?? 0) * env,
      ih: (vowel?.ih ?? 0) * env,
      oh: (vowel?.oh ?? 0) * env,
      ou: (vowel?.ou ?? 0) * env,
    }
  }
  // Seña de palabra: vocalización sutil alternando "aa"/"oh".
  const mouthing = Math.sin(Math.PI * p)
  const syllable = 0.5 + 0.5 * Math.sin(p * Math.PI * 4)
  const face: NonManual = {
    ...NEUTRAL_FACE,
    aa: 0.32 * mouthing * syllable,
    oh: 0.22 * mouthing * (1 - syllable),
  }
  if (QUESTION_GLOSSES.has(seg.label)) return { ...face, surprised: 0.45, headTilt: 0.13, headPitch: -0.1 }
  if (HAPPY_GLOSSES.has(seg.label)) return { ...face, happy: 0.5 }
  if (SAD_GLOSSES.has(seg.label)) return { ...face, sad: seg.label === "TRISTE" ? 0.85 : 0.5, headPitch: 0.08 }
  return face
}

const mixFace = (a: NonManual, b: NonManual, t: number): NonManual => {
  const out: Record<string, number> = {}
  for (const k of Object.keys(a) as (keyof NonManual)[]) out[k] = a[k] + (b[k] - a[k]) * t
  return out as unknown as NonManual
}

const weakKeyOf = (seg: TimelineSegment): HandKey => seg.weak ?? REST_KEY

/** Muestra la línea de tiempo en `tMs` (mismo reloj que el avatar 2D). */
export const sampleTimeline3D = (timeline: Timeline, tMs: number): Frame3D => {
  const segs = timeline.segments
  const t = Math.min(Math.max(0, tMs), timeline.duration)
  const index = findSegmentIndex(timeline, t)
  const seg = segs[index]
  if (!seg) {
    return {
      dominant: [{ key: handKey3D(REST_KEY, 0, "dominant"), weight: 1 }],
      weak: [{ key: handKey3D(REST_KEY, 0, "weak"), weight: 1 }],
      face: NEUTRAL_FACE,
      segmentIndex: 0,
    }
  }
  if (t >= seg.start || index === 0) {
    const span = seg.end - seg.start
    const phase = span > 0 ? (t - seg.start) / span : 1
    return {
      dominant: [{ key: handKey3D(seg.dominant, phase, "dominant"), weight: 1 }],
      weak: [{ key: handKey3D(weakKeyOf(seg), seg.weak ? phase : 0, "weak"), weight: 1 }],
      face: nonManualFor(seg, phase),
      segmentIndex: index,
    }
  }
  const prev = segs[index - 1] ?? seg
  const span = seg.start - prev.end
  const u = easeInOut(span > 0 ? (t - prev.end) / span : 1)
  return {
    dominant: [
      { key: handKey3D(prev.dominant, 1, "dominant"), weight: 1 - u },
      { key: handKey3D(seg.dominant, 0, "dominant"), weight: u },
    ],
    weak: [
      { key: handKey3D(weakKeyOf(prev), prev.weak ? 1 : 0, "weak"), weight: 1 - u },
      { key: handKey3D(weakKeyOf(seg), 0, "weak"), weight: u },
    ],
    face: mixFace(nonManualFor(prev, 1), nonManualFor(seg, 0), u),
    segmentIndex: index,
  }
}
