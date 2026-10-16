/**
 * Lematizador ligero del español para la búsqueda en el léxico.
 *
 * El léxico solo lista formas base (infinitivos, masculino singular). Este módulo genera, para
 * una palabra ya normalizada con `lexiconKey` (minúsculas, sin tildes, ñ→n), una lista ordenada
 * de posibles formas base. La generación es deliberadamente liberal: quien llama filtra por lo
 * que existe en el léxico (`lookupLemma`).
 *
 * Orden de los candidatos:
 *   1. la propia palabra (así `lookupLemma("casa", has)` devuelve "casa" y no "casar");
 *   2. tabla de verbos irregulares (generada con un conjugador a partir de `VERB_SPECS`);
 *   3. morfología nominal: plural, género, diminutivos/aumentativos, superlativo, -mente;
 *   4. pronombres enclíticos (ayúdame, dámelo, sentarse, diciéndoselo);
 *   5. análisis verbal regular (-ar/-er/-ir en todos los tiempos) con cambios de raíz y ortográficos.
 */

type VerbClass = "ar" | "er" | "ir"

/** Cambio de raíz: reemplaza la ÚLTIMA aparición de `from` por `to` en la raíz. */
type StemChange = readonly [from: string, to: string]

export interface VerbSpec {
  readonly inf: string
  /** Cambio en las formas "bota" (presente 1s,2s,3s,3p e imperativo). */
  readonly boot?: StemChange
  /** Cambio débil de los verbos -ir (pret. 3s/3p, subj. 1p/2p, gerundio, imperf. subj.). */
  readonly weak?: StemChange
  /** Presente de indicativo completo (6 formas). */
  readonly presInd?: readonly string[]
  /** Solo la 1.ª persona del presente (tengo, conozco); también da la raíz del subjuntivo. */
  readonly yo?: string
  /** Presente de subjuntivo: raíz ("teng") o las 6 formas. */
  readonly subj?: string | readonly string[]
  /** Pretérito: raíz fuerte ("dij", "tuv") o las 6 formas. */
  readonly pret?: string | readonly string[]
  /** Pretérito imperfecto de indicativo completo (era, iba, veía). */
  readonly imperf?: readonly string[]
  /** Raíz de futuro/condicional (dir, har, tendr…). */
  readonly fut?: string
  /** Imperativo de tú (di, haz, pon, ten, ven, sal, ve). */
  readonly imp?: string
  readonly ger?: string
  /** Participio(s) en masculino singular. */
  readonly part?: string | readonly string[]
  /** -cer/-cir con "zc" (conozco, conduzca). */
  readonly zc?: boolean
  readonly extra?: readonly string[]
}

const ENDINGS = {
  presInd: {
    ar: ["o", "as", "a", "amos", "ais", "an"],
    er: ["o", "es", "e", "emos", "eis", "en"],
    ir: ["o", "es", "e", "imos", "is", "en"],
  },
  presSubj: {
    ar: ["e", "es", "e", "emos", "eis", "en"],
    er: ["a", "as", "a", "amos", "ais", "an"],
    ir: ["a", "as", "a", "amos", "ais", "an"],
  },
  pret: {
    ar: ["e", "aste", "o", "amos", "asteis", "aron"],
    er: ["i", "iste", "io", "imos", "isteis", "ieron"],
    ir: ["i", "iste", "io", "imos", "isteis", "ieron"],
  },
  imperf: {
    ar: ["aba", "abas", "aba", "abamos", "abais", "aban"],
    er: ["ia", "ias", "ia", "iamos", "iais", "ian"],
    ir: ["ia", "ias", "ia", "iamos", "iais", "ian"],
  },
} as const

const FUT = ["e", "as", "a", "emos", "eis", "an"]
const COND = ["ia", "ias", "ia", "iamos", "iais", "ian"]
const IMPERF_SUBJ = ["ra", "ras", "ra", "ramos", "rais", "ran", "se", "ses", "se", "semos", "seis", "sen"]
const STRONG_PRET = ["e", "iste", "o", "imos", "isteis", "ieron"]
const BOOT = new Set([0, 1, 2, 5])
const VOWEL = /[aeiou]$/

const classOf = (inf: string): VerbClass => inf.slice(-2) as VerbClass

const replaceLast = (s: string, [from, to]: StemChange): string => {
  const i = s.lastIndexOf(from)
  return i < 0 ? s : s.slice(0, i) + to + s.slice(i + from.length)
}

/** Une raíz y desinencia aplicando los cambios ortográficos del español (busqué, cojo, sigo, leyó…). */
const join = (stem: string, ending: string, cls: VerbClass, zc = false): string => {
  const e0 = ending[0] ?? ""
  if (cls === "ar" && e0 === "e") {
    if (stem.endsWith("c")) return `${stem.slice(0, -1)}qu${ending}`
    if (stem.endsWith("g")) return `${stem}u${ending}`
    if (stem.endsWith("z")) return `${stem.slice(0, -1)}c${ending}`
  }
  if (cls !== "ar" && (e0 === "a" || e0 === "o")) {
    if (stem.endsWith("gu")) return stem.slice(0, -1) + ending
    if (stem.endsWith("g")) return `${stem.slice(0, -1)}j${ending}`
    if (stem.endsWith("c")) return stem.slice(0, -1) + (zc && VOWEL.test(stem.slice(0, -1)) ? "zc" : "z") + ending
  }
  // i átona entre vocales → y (leyó, leyendo, oyeron, construyó)
  if (VOWEL.test(stem) && /^i[eo]/.test(ending)) return `${stem}y${ending.slice(1)}`
  return stem + ending
}

const strongPret = (st: string): string[] => STRONG_PRET.map((e) => (st.endsWith("j") && e === "ieron" ? `${st}eron` : st + e))

const withGender = (m: string): string[] => {
  const base = m.endsWith("o") ? m.slice(0, -1) : m
  return m.endsWith("o") ? [m, `${base}a`, `${base}os`, `${base}as`] : [m]
}

/** Conjuga un verbo según su especificación (formas normalizadas, sin vosotros imperativo). */
export const conjugate = (spec: VerbSpec | string): string[] => {
  const s: VerbSpec = typeof spec === "string" ? { inf: spec } : spec
  const cls = classOf(s.inf)
  const stem = s.inf.slice(0, -2)
  const boot = s.boot ? replaceLast(stem, s.boot) : stem
  const weak = s.weak ? replaceLast(stem, s.weak) : stem
  const j = (st: string, e: string) => join(st, e, cls, s.zc)
  const out: string[] = [s.inf]

  const presInd = s.presInd ?? ENDINGS.presInd[cls].map((e, i) => (i === 0 && s.yo ? s.yo : j(BOOT.has(i) ? boot : stem, e)))
  out.push(...presInd)

  const yoStem = s.yo ? s.yo.slice(0, -1) : undefined
  const subj =
    typeof s.subj === "object"
      ? s.subj
      : ENDINGS.presSubj[cls].map((e, i) => {
          // Raíz explícita o tomada del "yo" (teng-a, conozc-a, sep-a): sin ajustes ortográficos.
          const fixed = typeof s.subj === "string" ? s.subj : yoStem
          return fixed !== undefined ? fixed + e : j(BOOT.has(i) ? boot : cls === "ir" ? weak : stem, e)
        })
  out.push(...subj)

  const pret =
    typeof s.pret === "object"
      ? s.pret
      : typeof s.pret === "string"
        ? strongPret(s.pret)
        : ENDINGS.pret[cls].map((e, i) => j(cls === "ir" && (i === 2 || i === 5) ? weak : stem, e))
  out.push(...pret)
  if (typeof s.pret === "string" && s.pret.endsWith("c")) out.push(`${s.pret.slice(0, -1)}zo`) // hizo

  // Imperfecto de subjuntivo desde la 3.ª plural del pretérito (dijeron → dijera/dijese).
  const p3 = pret[5]
  if (p3?.endsWith("ron")) out.push(...IMPERF_SUBJ.map((e) => p3.slice(0, -3) + e))

  out.push(...(s.imperf ?? ENDINGS.imperf[cls].map((e) => stem + e)))
  const futStem = s.fut ?? s.inf
  out.push(...FUT.map((e) => futStem + e), ...COND.map((e) => futStem + e))
  out.push(s.imp ?? presInd[2] ?? "")
  out.push(s.ger ?? (cls === "ar" ? `${stem}ando` : j(cls === "ir" ? weak : stem, "iendo")))
  const parts = s.part === undefined ? [`${stem}${cls === "ar" ? "ado" : "ido"}`] : typeof s.part === "string" ? [s.part] : s.part
  for (const p of parts) out.push(...withGender(p))
  out.push(...(s.extra ?? []))
  return [...new Set(out.filter(Boolean))]
}

// ── Verbos irregulares ────────────────────────────────────────────────────────────────────────

const E_IE: StemChange = ["e", "ie"]
const O_UE: StemChange = ["o", "ue"]
const E_I: StemChange = ["e", "i"]
const O_U: StemChange = ["o", "u"]

const reirLike = (prefix: string): VerbSpec => ({
  inf: `${prefix}reir`,
  presInd: ["rio", "ries", "rie", "reimos", "reis", "rien"].map((f) => prefix + f),
  subj: ["ria", "rias", "ria", "riamos", "riais", "rian"].map((f) => prefix + f),
  pret: ["rei", "reiste", "rio", "reimos", "reisteis", "rieron"].map((f) => prefix + f),
  ger: `${prefix}riendo`,
  part: `${prefix}reido`,
})

const compound = (prefix: string, base: VerbSpec): VerbSpec => {
  const p = (x: string) => prefix + x
  return {
    ...base,
    inf: p(base.inf),
    yo: base.yo && p(base.yo),
    subj: typeof base.subj === "string" ? p(base.subj) : base.subj?.map(p),
    pret: typeof base.pret === "string" ? p(base.pret) : base.pret?.map(p),
    fut: base.fut && p(base.fut),
    imp: base.imp && p(base.imp),
    ger: base.ger && p(base.ger),
    part: typeof base.part === "string" ? p(base.part) : base.part?.map(p),
    presInd: base.presInd?.map(p),
    extra: base.extra?.map(p),
  }
}

const TENER: VerbSpec = { inf: "tener", yo: "tengo", boot: E_IE, pret: "tuv", fut: "tendr", imp: "ten" }
const PONER: VerbSpec = { inf: "poner", yo: "pongo", pret: "pus", fut: "pondr", imp: "pon", part: "puesto" }
const VENIR: VerbSpec = { inf: "venir", yo: "vengo", boot: E_IE, weak: E_I, pret: "vin", fut: "vendr", imp: "ven" }
const HACER: VerbSpec = { inf: "hacer", yo: "hago", pret: "hic", fut: "har", imp: "haz", part: "hecho" }
const TRAER: VerbSpec = { inf: "traer", yo: "traigo", pret: "traj", part: "traido" }
const DECIR: VerbSpec = { inf: "decir", yo: "digo", boot: E_I, weak: E_I, pret: "dij", fut: "dir", imp: "di", part: "dicho" }

/**
 * Verbos irregulares o con cambios de raíz frecuentes. El orden importa en formas ambiguas:
 * "fui"/"fue"/"fuera" → ir antes que ser; "ve" → ir antes que ver; "siento" → sentir antes que sentar.
 */
export const VERB_SPECS: readonly VerbSpec[] = [
  {
    inf: "ir",
    presInd: ["voy", "vas", "va", "vamos", "vais", "van"],
    subj: ["vaya", "vayas", "vaya", "vayamos", "vayais", "vayan"],
    pret: ["fui", "fuiste", "fue", "fuimos", "fuisteis", "fueron"],
    imperf: ["iba", "ibas", "iba", "ibamos", "ibais", "iban"],
    imp: "ve",
    ger: "yendo",
    extra: ["vamonos", "idos"],
  },
  {
    inf: "ser",
    presInd: ["soy", "eres", "es", "somos", "sois", "son"],
    subj: ["sea", "seas", "sea", "seamos", "seais", "sean"],
    pret: ["fui", "fuiste", "fue", "fuimos", "fuisteis", "fueron"],
    imperf: ["era", "eras", "era", "eramos", "erais", "eran"],
    imp: "se",
    ger: "siendo",
    part: "sido",
  },
  { inf: "estar", presInd: ["estoy", "estas", "esta", "estamos", "estais", "estan"], pret: "estuv" },
  { inf: "haber", presInd: ["he", "has", "ha", "hemos", "habeis", "han"], subj: "hay", pret: "hub", fut: "habr", extra: ["hay"] },
  TENER,
  HACER,
  DECIR,
  { inf: "poder", boot: O_UE, weak: O_U, pret: "pud", fut: "podr" },
  { inf: "querer", boot: E_IE, pret: "quis", fut: "querr" },
  { inf: "saber", yo: "se", subj: "sep", pret: "sup", fut: "sabr" },
  VENIR,
  PONER,
  { inf: "salir", yo: "salgo", fut: "saldr", imp: "sal" },
  {
    inf: "dar",
    presInd: ["doy", "das", "da", "damos", "dais", "dan"],
    subj: ["de", "des", "de", "demos", "deis", "den"],
    pret: ["di", "diste", "dio", "dimos", "disteis", "dieron"],
  },
  {
    inf: "ver",
    presInd: ["veo", "ves", "ve", "vemos", "veis", "ven"],
    subj: "ve",
    imperf: ["veia", "veias", "veia", "veiamos", "veiais", "veian"],
    part: "visto",
  },
  { inf: "oir", presInd: ["oigo", "oyes", "oye", "oimos", "ois", "oyen"], yo: "oigo", part: "oido" },
  TRAER,
  { inf: "caer", yo: "caigo", part: "caido" },
  { inf: "conocer", zc: true },
  { inf: "parecer", zc: true },
  { inf: "agradecer", zc: true },
  { inf: "conducir", zc: true, pret: "conduj" },
  { inf: "traducir", zc: true, pret: "traduj" },
  { inf: "producir", zc: true, pret: "produj" },
  { inf: "dormir", boot: O_UE, weak: O_U },
  { inf: "morir", boot: O_UE, weak: O_U, part: "muerto" },
  { inf: "pedir", boot: E_I, weak: E_I },
  { inf: "despedir", boot: E_I, weak: E_I },
  { inf: "seguir", boot: E_I, weak: E_I },
  { inf: "conseguir", boot: E_I, weak: E_I },
  { inf: "servir", boot: E_I, weak: E_I },
  { inf: "repetir", boot: E_I, weak: E_I },
  { inf: "vestir", boot: E_I, weak: E_I },
  { inf: "medir", boot: E_I, weak: E_I },
  { inf: "elegir", boot: E_I, weak: E_I },
  { inf: "corregir", boot: E_I, weak: E_I },
  { inf: "sentir", boot: E_IE, weak: E_I },
  { inf: "mentir", boot: E_IE, weak: E_I },
  { inf: "preferir", boot: E_IE, weak: E_I },
  { inf: "divertir", boot: E_IE, weak: E_I },
  { inf: "sugerir", boot: E_IE, weak: E_I },
  reirLike(""),
  reirLike("son"),
  // freír: sin "frío/fría" (adjetivo mucho más frecuente)
  { inf: "freir", part: ["frito", "freido"], extra: ["frie", "fries", "frien", "friendo", "frieron", "freimos"] },
  { inf: "jugar", boot: ["u", "ue"] },
  { inf: "volver", boot: O_UE, part: "vuelto" },
  { inf: "devolver", boot: O_UE, part: "devuelto" },
  { inf: "resolver", boot: O_UE, part: "resuelto" },
  { inf: "contar", boot: O_UE },
  { inf: "costar", boot: O_UE },
  { inf: "encontrar", boot: O_UE },
  { inf: "mostrar", boot: O_UE },
  { inf: "recordar", boot: O_UE },
  { inf: "acordar", boot: O_UE },
  { inf: "acostar", boot: O_UE },
  { inf: "probar", boot: O_UE },
  { inf: "sonar", boot: O_UE }, // soñar y sonar comparten clave
  { inf: "volar", boot: O_UE },
  { inf: "almorzar", boot: O_UE },
  { inf: "mover", boot: O_UE },
  { inf: "llover", boot: O_UE },
  { inf: "doler", boot: O_UE },
  { inf: "empezar", boot: E_IE },
  { inf: "comenzar", boot: E_IE },
  { inf: "pensar", boot: E_IE },
  { inf: "entender", boot: E_IE },
  { inf: "perder", boot: E_IE },
  { inf: "cerrar", boot: E_IE },
  { inf: "despertar", boot: E_IE },
  { inf: "sentar", boot: E_IE },
  { inf: "recomendar", boot: E_IE },
  { inf: "nevar", boot: E_IE },
  { inf: "andar", pret: "anduv" },
  { inf: "caber", yo: "quepo", pret: "cup", fut: "cabr" },
  { inf: "valer", yo: "valgo", fut: "valdr" },
  { inf: "satisfacer", yo: "satisfago", pret: "satisfic", fut: "satisfar", imp: "satisfaz", part: "satisfecho" },
  { inf: "leer" },
  { inf: "creer" },
  { inf: "construir", boot: ["u", "uy"] },
  { inf: "destruir", boot: ["u", "uy"] },
  { inf: "incluir", boot: ["u", "uy"] },
  { inf: "huir", boot: ["u", "uy"] },
  { inf: "oler", boot: ["o", "hue"] },
  { inf: "adquirir", boot: ["i", "ie"] },
  { inf: "escribir", part: "escrito" },
  { inf: "describir", part: "descrito" },
  { inf: "abrir", part: "abierto" },
  { inf: "cubrir", part: "cubierto" },
  { inf: "descubrir", part: "descubierto" },
  { inf: "romper", part: "roto" },
  { inf: "imprimir", part: ["impreso", "imprimido"] },
  compound("man", TENER),
  compound("ob", TENER),
  compound("con", TENER),
  compound("de", TENER),
  compound("sup", PONER),
  compound("pro", PONER),
  compound("com", PONER),
  compound("con", VENIR),
  compound("pre", VENIR),
  compound("des", HACER),
  compound("re", HACER),
  compound("a", TRAER),
  compound("dis", TRAER),
  compound("pre", DECIR),
]

/** Forma → lemas, en el orden de `VERB_SPECS`. */
const IRREGULAR: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, string[]>()
  for (const spec of VERB_SPECS)
    for (const form of conjugate(spec)) {
      if (form === spec.inf) continue
      const lemmas = map.get(form) ?? []
      if (!lemmas.includes(spec.inf)) lemmas.push(spec.inf)
      map.set(form, lemmas)
    }
  return map
})()

/** Imperativo de tú → lemas (siéntate → sentar, aunque "sienta" también sea subjuntivo de sentir). */
const TU_IMPERATIVE: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, string[]>()
  for (const spec of VERB_SPECS) {
    const imp = spec.imp ?? conjugate({ ...spec, extra: [] })[3]
    if (imp) map.set(imp, [...(map.get(imp) ?? []), spec.inf])
  }
  return map
})()

/** Lemas de la tabla de irregulares para una forma exacta ("fui" → ["ir", "ser"]). */
export const irregularLemmas = (word: string): readonly string[] => IRREGULAR.get(word) ?? []

// ── Análisis verbal regular ───────────────────────────────────────────────────────────────────

/** Desinencia → clases verbales posibles, en orden de frecuencia (indicativo antes que subjuntivo). */
const VERB_SUFFIXES: readonly (readonly [string, readonly VerbClass[]])[] = (() => {
  const map = new Map<string, VerbClass[]>()
  const add = (suffix: string, cls: VerbClass) => {
    const list = map.get(suffix) ?? []
    if (!list.includes(cls)) list.push(cls)
    map.set(suffix, list)
    // i átona tras vocal → y (le-yó, constru-yendo)
    if (cls !== "ar" && /^i[eo]/.test(suffix)) add(`y${suffix.slice(1)}`, cls)
  }
  const classes: VerbClass[] = ["ar", "er", "ir"]
  for (const tense of [ENDINGS.presInd, ENDINGS.pret, ENDINGS.imperf, ENDINGS.presSubj])
    for (const c of classes) for (const e of tense[c]) add(e, c)
  for (const c of classes) {
    for (const e of [...FUT, ...COND]) add(c + e, c)
    const subjBase = c === "ar" ? "a" : "ie"
    for (const e of IMPERF_SUBJ) add(subjBase + e, c)
    add(c === "ar" ? "ando" : "iendo", c)
    for (const e of ["o", "a", "os", "as"]) add(`${c === "ar" ? "ad" : "id"}${e}`, c)
  }
  return [...map.entries()].sort((a, b) => b[0].length - a[0].length)
})()

/** Transformaciones inversas de la raíz: ortografía (qu→c, gu→g, c→z, zc→c, j→g, -go, y) y cambios vocálicos. */
const STEM_TRANSFORMS: readonly ((s: string) => string[])[] = [
  (s) => (s.endsWith("qu") ? [`${s.slice(0, -2)}c`] : []),
  (s) => (s.endsWith("gu") ? [s.slice(0, -1)] : []),
  (s) => (s.endsWith("zc") ? [s.slice(0, -1)] : []),
  (s) => (s.endsWith("c") ? [`${s.slice(0, -1)}z`] : s.endsWith("z") ? [`${s.slice(0, -1)}c`] : []),
  (s) => (s.endsWith("j") ? [`${s.slice(0, -1)}g`] : []),
  (s) =>
    s.endsWith("ig") && VOWEL.test(s.slice(0, -2))
      ? [s.slice(0, -2)]
      : s.endsWith("g")
        ? [`${s}u`, s.slice(0, -1), `${s.slice(0, -1)}c`]
        : [],
  (s) => (s.endsWith("y") ? [s.slice(0, -1)] : []),
  (s) => (s.includes("ie") ? [replaceLast(s, ["ie", "e"]), replaceLast(s, ["ie", "i"])] : []),
  (s) => (s.includes("hue") ? [replaceLast(s, ["hue", "o"])] : []),
  (s) => (s.includes("ue") ? [replaceLast(s, ["ue", "o"]), replaceLast(s, ["ue", "u"])] : []),
  (s) => (/i[^aeiou]*$/.test(s) ? [replaceLast(s, ["i", "e"])] : []),
  (s) => (/u[^aeiou]*$/.test(s) ? [replaceLast(s, ["u", "o"])] : []),
]

const stemVariants = (stem: string, depth = 3): string[] => {
  const seen = [stem]
  let frontier = [stem]
  for (let d = 0; d < depth; d++) {
    const next: string[] = []
    for (const s of frontier)
      for (const t of STEM_TRANSFORMS)
        for (const v of t(s))
          if (v.length >= 1 && !seen.includes(v)) {
            seen.push(v)
            next.push(v)
          }
    frontier = next
  }
  return seen
}

const MIN_STEM = 2

const verbal = (word: string): string[] => {
  const out: string[] = []
  for (const [suffix, classes] of VERB_SUFFIXES) {
    if (!word.endsWith(suffix)) continue
    const stem = word.slice(0, -suffix.length)
    if (stem.length < MIN_STEM) continue
    for (const st of stemVariants(stem)) for (const c of classes) out.push(st + c)
  }
  return out
}

// ── Morfología nominal ───────────────────────────────────────────────────────────────────────

const POSSESSIVE_PLURALS: ReadonlyMap<string, string> = new Map([
  ["mis", "mi"],
  ["tus", "tu"],
])

const DIMINUTIVES = [
  "ecitos",
  "ecitas",
  "ecito",
  "ecita",
  "citos",
  "citas",
  "cito",
  "cita",
  "itos",
  "itas",
  "ito",
  "ita",
  "illos",
  "illas",
  "illo",
  "illa",
  "otes",
  "otas",
  "ote",
  "ota",
  "azos",
  "azas",
  "azo",
  "aza",
  "isimos",
  "isimas",
  "isimo",
  "isima",
] as const

const spellingBases = (b: string): string[] => {
  const out = [b]
  if (b.endsWith("qu")) out.push(`${b.slice(0, -2)}c`)
  if (b.endsWith("gu")) out.push(b.slice(0, -1))
  if (b.endsWith("c")) out.push(`${b.slice(0, -1)}z`)
  return out
}

/** Femeninos de 3 letras: la regla general -a→-o exige 4+ letras ("Ana" no debe dar "ano" = año). */
const SHORT_FEMININE: ReadonlyMap<string, string> = new Map([["tia", "tio"]])

const gender = (s: string): string[] => {
  const out: string[] = []
  const short = SHORT_FEMININE.get(s)
  if (short) out.push(short)
  if (s.endsWith("a") && s.length >= 4) {
    out.push(`${s.slice(0, -1)}o`)
    // doctora → doctor, campeona → campeon, alemana → aleman, inglesa → ingles
    if (/(or|on|an)a$/.test(s) || (s.endsWith("esa") && s.length >= 6)) out.push(s.slice(0, -1))
  }
  return out
}

const nominal = (word: string): string[] => {
  const out: string[] = []
  const singulars: string[] = []
  if (word.endsWith("ces")) singulars.push(`${word.slice(0, -3)}z`)
  if (word.endsWith("s") && !word.endsWith("ss")) singulars.push(word.slice(0, -1))
  if (word.endsWith("es")) singulars.push(word.slice(0, -2))
  for (const s of [word, ...singulars]) {
    if (s !== word) out.push(s)
    out.push(...gender(s))
  }
  for (const suffix of DIMINUTIVES) {
    if (!word.endsWith(suffix)) continue
    const base = word.slice(0, -suffix.length)
    if (base.length < 2) continue
    const fem = /as?$/.test(suffix)
    if (suffix.startsWith("isim") && base.endsWith("bil")) out.push(`${base.slice(0, -3)}ble`)
    for (const b of spellingBases(base)) out.push(fem ? `${b}a` : `${b}o`, fem ? `${b}o` : `${b}a`, b, `${b}e`)
  }
  if (word.endsWith("mente") && word.length >= 8) {
    const base = word.slice(0, -5)
    out.push(base, ...gender(base))
  }
  return out
}

// ── Enclíticos ───────────────────────────────────────────────────────────────────────────────

const OBJECT_CLITICS = ["los", "las", "les", "lo", "la", "le"]
const ALL_CLITICS = ["nos", "me", "te", "se", ...OBJECT_CLITICS]
const REFLEXIVE = new Set(["me", "te", "se", "nos"])

const isInfinitive = (s: string) => /(ar|er|ir)$/.test(s)

/** Hospedadores posibles tras quitar 1 o 2 enclíticos, con indicación de reflexivo. */
const cliticHosts = (word: string): { host: string; reflexive: boolean }[] => {
  const out: { host: string; reflexive: boolean }[] = []
  for (const p1 of ALL_CLITICS) {
    if (!word.endsWith(p1)) continue
    const h1 = word.slice(0, -p1.length)
    if (h1.length < 2) continue
    if (OBJECT_CLITICS.includes(p1))
      for (const p2 of ["me", "te", "se", "nos"]) {
        const h2 = h1.slice(0, -p2.length)
        if (h1.endsWith(p2) && h2.length >= 2) out.push({ host: h2, reflexive: REFLEXIVE.has(p2) })
      }
    out.push({ host: h1, reflexive: REFLEXIVE.has(p1) })
    // vámonos, sentémonos: la 1.ª plural pierde la -s ante "nos"
    if (p1 === "nos" && h1.endsWith("mo")) out.push({ host: `${h1}s`, reflexive: true })
  }
  return out
}

const enclitic = (word: string): string[] => {
  const out: string[] = []
  for (const { host, reflexive } of cliticHosts(word)) {
    const lemmas = isInfinitive(host) ? [host] : [...(TU_IMPERATIVE.get(host) ?? []), ...irregularLemmas(host), ...verbal(host)]
    for (const l of lemmas) {
      out.push(l)
      if (reflexive && isInfinitive(l)) out.push(`${l}se`)
    }
  }
  return out
}

// ── API ──────────────────────────────────────────────────────────────────────────────────────

/** Palabras que coinciden con formas verbales/nominales pero casi nunca lo son (preposiciones, demostrativos…). */
export const LEMMA_STOPWORDS: ReadonlySet<string> = new Set([
  "entre",
  "sobre",
  "hacia",
  "luego",
  "bajo",
  "fuera",
  "medio",
  "media",
  "este",
  "esto",
  "estos",
  "ese",
  "esa",
  "eso",
  "esos",
  "esas",
  "aquel",
  "aquella",
  "aquellos",
  "aquellas",
  "mismo",
  "misma",
  "solo",
  "sola",
  "pues",
  "mientras",
  "durante",
])

/** Las palabras de hasta este largo no se lematizan. */
export const MIN_LEMMATIZABLE_LENGTH = 3
const MIN_CANDIDATE_LENGTH = 3

/**
 * Candidatos a forma base de `word` (ya normalizada con `lexiconKey`), ordenados por
 * probabilidad y sin duplicados. El primer elemento es SIEMPRE la propia palabra. Las palabras
 * cortas (≤ 2 letras) y las de `LEMMA_STOPWORDS` devuelven solo `[word]`.
 */
export const lemmaCandidates = (word: string): string[] => {
  if (word.length < MIN_LEMMATIZABLE_LENGTH || LEMMA_STOPWORDS.has(word)) return [word]
  const out = new Set<string>([word])
  for (const l of irregularLemmas(word)) out.add(l)
  const possessive = POSSESSIVE_PLURALS.get(word)
  if (possessive) out.add(possessive)
  for (const l of [...nominal(word), ...enclitic(word), ...verbal(word)]) if (l.length >= MIN_CANDIDATE_LENGTH || l === "ir") out.add(l)
  return [...out]
}

/** Primer candidato de `lemmaCandidates(word)` que cumple `has` (incluida la propia palabra). */
export const lookupLemma = (word: string, has: (key: string) => boolean): string | undefined => lemmaCandidates(word).find(has)
