import { describe, expect, test } from "bun:test"
import { conjugate, irregularLemmas, LEMMA_STOPWORDS, lemmaCandidates, lexiconKey, lookupLemma, textToSigns, VERB_SPECS } from "../src"

/** Léxico ficticio de formas base: así los tests no dependen del léxico real, que cambia. */
const BASES = new Set(
  `
  hablar trabajar estudiar ayudar tomar llamar levantar sentar sentarse buscar llegar empezar averiguar jugar pensar
  cerrar despertar contar encontrar recordar almorzar comer beber entender aprender leer creer coger conocer vencer
  vivir escribir abrir pedir servir seguir conseguir elegir dormir morir sentir preferir construir huir incluir oir
  ir ser estar haber tener hacer decir poder querer saber venir poner salir dar ver traer caer conducir traducir
  volver mover llover andar caber valer satisfacer oler adquirir reir sonreir freir romper resolver vestir repetir
  mentir costar mostrar volar sonar comenzar perder producir destruir imprimir cubrir divertir echar
  casa amigo nino doctor luz vez cancion ciudad padre noche poco chico cerca ahora cafe pan corazon raton
  rapido feliz facil triste amable bueno perro abuelo hermano mama ingles aleman campeon mi tu
`
    .split(/\s+/)
    .filter(Boolean),
)
const has = (k: string) => BASES.has(k)
const lemma = (word: string) => lookupLemma(lexiconKey(word), has)
const glosses = (text: string) => textToSigns(text).tokens.map((t) => (t.type === "sign" ? t.gloss : `#${t.letters.join("")}`))

const check = (cases: readonly (readonly [string, string])[]) => {
  for (const [form, base] of cases) expect(lemma(form), form).toBe(base)
}

describe("lemmaCandidates: contrato", () => {
  test("el primer candidato es la propia palabra y no hay duplicados", () => {
    for (const w of ["casas", "dijeron", "ayudame", "poquito"]) {
      const c = lemmaCandidates(w)
      expect(c[0]).toBe(w)
      expect(new Set(c).size).toBe(c.length)
    }
  })

  test("las palabras cortas (≤ 2 letras) no se lematizan", () => {
    for (const w of ["va", "es", "di", "ve", "da", "he", "mi"]) expect(lemmaCandidates(w)).toEqual([w])
  })

  test("las palabras de LEMMA_STOPWORDS no se lematizan", () => {
    for (const w of ["entre", "sobre", "hacia", "luego", "este", "fuera"]) {
      expect(LEMMA_STOPWORDS.has(w)).toBe(true)
      expect(lemmaCandidates(w)).toEqual([w])
    }
  })

  test("si la forma exacta existe, gana sobre cualquier lema", () => {
    const withCasa = (k: string) => k === "casa" || k === "casar"
    expect(lookupLemma("casa", withCasa)).toBe("casa")
    expect(lookupLemma("casas", withCasa)).toBe("casa")
    expect(lookupLemma("casamos", withCasa)).toBe("casar")
    expect(lookupLemma("tomate", (k) => k === "tomate" || k === "tomar")).toBe("tomate")
  })

  test("no inventa lemas en palabras que solo se parecen", () => {
    expect(lookupLemma("mesa", (k) => k === "mes")).toBeUndefined()
    expect(lookupLemma("vida", (k) => k === "ver")).toBeUndefined()
    expect(lookupLemma("mes", (k) => k === "me")).toBeUndefined()
    expect(lookupLemma("xyzw", has)).toBeUndefined()
    // "Ana" no debe convertirse en "ano" (= año tras ñ→n); "tía" sí da "tío"
    expect(lookupLemma("ana", (k) => k === "ano")).toBeUndefined()
    expect(lookupLemma("tia", (k) => k === "tio")).toBe("tio")
    expect(lookupLemma("tias", (k) => k === "tio")).toBe("tio")
  })
})

describe("morfología nominal", () => {
  test("plurales", () => {
    check([
      ["casas", "casa"],
      ["amigos", "amigo"],
      ["doctores", "doctor"],
      ["luces", "luz"],
      ["veces", "vez"],
      ["canciones", "cancion"],
      ["ciudades", "ciudad"],
      ["padres", "padre"],
      ["noches", "noche"],
      ["felices", "feliz"],
      ["mis", "mi"],
      ["tus", "tu"],
    ])
  })

  test("género", () => {
    check([
      ["amiga", "amigo"],
      ["amigas", "amigo"],
      ["niñas", "nino"],
      ["niña", "nino"],
      ["doctora", "doctor"],
      ["doctoras", "doctor"],
      ["inglesa", "ingles"],
      ["alemana", "aleman"],
      ["campeona", "campeon"],
      ["rápida", "rapido"],
      ["buenas", "bueno"],
    ])
  })

  test("diminutivos y aumentativos (con qu→c, gu→g, c→z)", () => {
    check([
      ["casita", "casa"],
      ["casitas", "casa"],
      ["poquito", "poco"],
      ["amiguito", "amigo"],
      ["amiguitas", "amigo"],
      ["lucecita", "luz"],
      ["chiquito", "chico"],
      ["cerquita", "cerca"],
      ["ahorita", "ahora"],
      ["cafecito", "cafe"],
      ["panecito", "pan"],
      ["corazoncito", "corazon"],
      ["perrito", "perro"],
      ["abuelita", "abuelo"],
      ["hermanitos", "hermano"],
      ["chiquillo", "chico"],
      ["perrote", "perro"],
      ["mamita", "mama"],
    ])
  })

  test("superlativos y adverbios en -mente", () => {
    check([
      ["rapidísimo", "rapido"],
      ["felicísimo", "feliz"],
      ["buenísima", "bueno"],
      ["facilísimo", "facil"],
      ["amabilísimo", "amable"],
      ["rápidamente", "rapido"],
      ["fácilmente", "facil"],
      ["felizmente", "feliz"],
      ["tristemente", "triste"],
      ["amablemente", "amable"],
    ])
  })
})

describe("verbos regulares", () => {
  test("-ar en todos los tiempos", () => {
    check([
      ["hablo", "hablar"],
      ["hablas", "hablar"],
      ["hablamos", "hablar"],
      ["hablan", "hablar"],
      ["hablé", "hablar"],
      ["hablaste", "hablar"],
      ["habló", "hablar"],
      ["hablaron", "hablar"],
      ["hablaba", "hablar"],
      ["hablábamos", "hablar"],
      ["hablaré", "hablar"],
      ["hablaremos", "hablar"],
      ["hablaría", "hablar"],
      ["hablaríamos", "hablar"],
      ["hable", "hablar"],
      ["hablemos", "hablar"],
      ["hablara", "hablar"],
      ["hablásemos", "hablar"],
      ["hablando", "hablar"],
      ["hablado", "hablar"],
      ["habladas", "hablar"],
      ["trabajaron", "trabajar"],
      ["estudiábamos", "estudiar"],
    ])
  })

  test("-er e -ir en todos los tiempos", () => {
    check([
      ["comemos", "comer"],
      ["comiste", "comer"],
      ["comieron", "comer"],
      ["comía", "comer"],
      ["comeremos", "comer"],
      ["comerían", "comer"],
      ["comamos", "comer"],
      ["comiera", "comer"],
      ["comiésemos", "comer"],
      ["comiendo", "comer"],
      ["comidos", "comer"],
      ["vivimos", "vivir"],
      ["viviste", "vivir"],
      ["vivían", "vivir"],
      ["viviremos", "vivir"],
      ["vivan", "vivir"],
      ["viviendo", "vivir"],
      ["vivida", "vivir"],
      ["aprendiste", "aprender"],
      ["entendiste", "entender"],
    ])
  })

  test("todas las formas generadas de verbos regulares vuelven a su infinitivo", () => {
    for (const inf of ["hablar", "trabajar", "comer", "aprender", "vivir", "escribir", "ayudar", "beber"]) {
      const only = (k: string) => k === inf
      const misses = conjugate(inf).filter((f) => f !== inf && lookupLemma(f, only) !== inf)
      expect(misses, inf).toEqual([])
    }
  })
})

describe("cambios de raíz y ortográficos", () => {
  test("cambios de raíz (e→ie, o→ue, u→ue, e→i, i→ie)", () => {
    check([
      ["pienso", "pensar"],
      ["cierran", "cerrar"],
      ["despiertas", "despertar"],
      ["entienden", "entender"],
      ["cuento", "contar"],
      ["encuentras", "encontrar"],
      ["recuerdo", "recordar"],
      ["vuelvo", "volver"],
      ["llueve", "llover"],
      ["juego", "jugar"],
      ["juegan", "jugar"],
      ["pido", "pedir"],
      ["pidió", "pedir"],
      ["pidiendo", "pedir"],
      ["sirve", "servir"],
      ["duermo", "dormir"],
      ["durmieron", "dormir"],
      ["murió", "morir"],
      ["prefieres", "preferir"],
      ["sintió", "sentir"],
      ["adquiero", "adquirir"],
      ["huele", "oler"],
    ])
  })

  test("cambios ortográficos (qu, gu, c, zc, j, -go, -uyo, y)", () => {
    check([
      ["busqué", "buscar"],
      ["busquemos", "buscar"],
      ["llegué", "llegar"],
      ["lleguen", "llegar"],
      ["empecé", "empezar"],
      ["empiece", "empezar"],
      ["almuerzo", "almorzar"],
      ["averigüé", "averiguar"],
      ["juegue", "jugar"],
      ["conozco", "conocer"],
      ["conozcamos", "conocer"],
      ["venzo", "vencer"],
      ["cojo", "coger"],
      ["elijo", "elegir"],
      ["sigo", "seguir"],
      ["consigues", "conseguir"],
      ["construyo", "construir"],
      ["construyeron", "construir"],
      ["huyendo", "huir"],
      ["incluye", "incluir"],
      ["leyendo", "leer"],
      ["leyó", "leer"],
      ["creyeron", "creer"],
      ["oyendo", "oir"],
      ["conduzco", "conducir"],
      ["traduje", "traducir"],
      ["produjeron", "producir"],
    ])
  })
})

describe("verbos irregulares", () => {
  test("presente con -go y otros irregulares de 1.ª persona", () => {
    check([
      ["tengo", "tener"],
      ["pongo", "poner"],
      ["salgo", "salir"],
      ["vengo", "venir"],
      ["valgo", "valer"],
      ["traigo", "traer"],
      ["caigo", "caer"],
      ["oigo", "oir"],
      ["hago", "hacer"],
      ["digo", "decir"],
      ["quepo", "caber"],
      ["satisfago", "satisfacer"],
      ["voy", "ir"],
      ["doy", "dar"],
      ["estoy", "estar"],
      ["soy", "ser"],
    ])
  })

  test("pretéritos fuertes", () => {
    check([
      ["dije", "decir"],
      ["dijo", "decir"],
      ["dijeron", "decir"],
      ["hice", "hacer"],
      ["hizo", "hacer"],
      ["quise", "querer"],
      ["supe", "saber"],
      ["pude", "poder"],
      ["puse", "poner"],
      ["vine", "venir"],
      ["tuve", "tener"],
      ["estuvimos", "estar"],
      ["anduve", "andar"],
      ["traje", "traer"],
      ["conduje", "conducir"],
      ["cupo", "caber"],
      ["hubo", "haber"],
      ["diste", "dar"],
      ["dio", "dar"],
      ["vimos", "ver"],
      ["vio", "ver"],
      ["fuimos", "ir"],
      ["satisfizo", "satisfacer"],
    ])
  })

  test("futuro y condicional irregulares", () => {
    check([
      ["diré", "decir"],
      ["haré", "hacer"],
      ["querré", "querer"],
      ["sabré", "saber"],
      ["podremos", "poder"],
      ["pondrá", "poner"],
      ["saldrán", "salir"],
      ["tendría", "tener"],
      ["vendríamos", "venir"],
      ["habrá", "haber"],
      ["cabría", "caber"],
      ["valdrá", "valer"],
    ])
  })

  test("subjuntivos, imperativos y gerundios irregulares", () => {
    check([
      ["quisiera", "querer"],
      ["pudiera", "poder"],
      ["tuviese", "tener"],
      ["dijera", "decir"],
      ["sepa", "saber"],
      ["vaya", "ir"],
      ["haya", "haber"],
      ["tenga", "tener"],
      ["haz", "hacer"],
      ["pon", "poner"],
      ["sal", "salir"],
      ["diciendo", "decir"],
      ["pudiendo", "poder"],
      ["viniendo", "venir"],
      ["durmiendo", "dormir"],
      ["yendo", "ir"],
      ["riendo", "reir"],
      ["sonríe", "sonreir"],
    ])
  })

  test("participios irregulares", () => {
    check([
      ["dicho", "decir"],
      ["hecho", "hacer"],
      ["visto", "ver"],
      ["puesto", "poner"],
      ["escrito", "escribir"],
      ["abierto", "abrir"],
      ["vuelto", "volver"],
      ["roto", "romper"],
      ["muerto", "morir"],
      ["cubierto", "cubrir"],
      ["frito", "freir"],
      ["impreso", "imprimir"],
      ["resuelto", "resolver"],
      ["escritas", "escribir"],
      ["abiertos", "abrir"],
    ])
  })

  test("ambigüedades: fui → ir antes que ser; siento → sentir antes que sentar", () => {
    expect(irregularLemmas("fui")).toEqual(["ir", "ser"])
    expect(irregularLemmas("fueron")).toEqual(["ir", "ser"])
    expect(lookupLemma("fui", (k) => k === "ser")).toBe("ser")
    expect(irregularLemmas("siento")).toEqual(["sentir", "sentar"])
  })

  test("todas las formas de la tabla de irregulares vuelven a su infinitivo", () => {
    for (const spec of VERB_SPECS) {
      const misses = conjugate(spec).filter((f) => f.length > 2 && !LEMMA_STOPWORDS.has(f) && !lemmaCandidates(f).includes(spec.inf))
      expect(misses, spec.inf).toEqual([])
    }
  })
})

describe("pronombres enclíticos", () => {
  test("con imperativo, infinitivo y gerundio", () => {
    check([
      ["ayúdame", "ayudar"],
      ["dámelo", "dar"],
      ["dime", "decir"],
      ["díselo", "decir"],
      ["hazlo", "hacer"],
      ["ponte", "poner"],
      ["diciéndoselo", "decir"],
      ["comerlo", "comer"],
      ["llámame", "llamar"],
      ["escríbeme", "escribir"],
      ["pídele", "pedir"],
      ["vámonos", "ir"],
      ["verte", "ver"],
      ["ayudarnos", "ayudar"],
      ["tómatela", "tomar"],
    ])
  })

  test("reflexivos: se conserva también la forma pronominal", () => {
    expect(lemma("levántate")).toBe("levantar")
    expect(lemmaCandidates("levantate")).toContain("levantarse")
    expect(lemma("siéntate")).toBe("sentar")
    expect(lemmaCandidates("sentarse")).toEqual(expect.arrayContaining(["sentarse", "sentar"]))
    expect(lookupLemma("sentandose", (k) => k === "sentarse")).toBe("sentarse")
    expect(lookupLemma("sentarse", (k) => k === "sentar")).toBe("sentar")
  })
})

describe("integración con textToSigns", () => {
  test("verbos conjugados y enclíticos usan la seña de su forma base", () => {
    expect(glosses("¿Me entendiste?")).toContain("ENTENDER")
    expect(glosses("Quisiera tomar agua")).toEqual(["QUERER", "BEBER", "AGUA"])
    expect(glosses("Ayúdame por favor")).toEqual(["AYUDA", "POR-FAVOR"])
    expect(glosses("Estudiábamos")).toEqual(["ESCUELA"])
    expect(glosses("Mis amiguitas trabajaron")).toEqual(["YO", "AMIGO", "TRABAJO"])
    expect(glosses("Ayudaste a tus amigas")).toEqual(["AYUDA", "TU", "AMIGO"])
    expect(glosses("Comimos y bebimos")).toEqual(["COMER", "BEBER"])
    expect(glosses("¿Supiste?")).toEqual(["SABER"])
    expect(glosses("Queríamos comer")).toEqual(["QUERER", "COMER"])
    expect(glosses("Las doctoras están felices")).toEqual(["DOCTOR", "FELIZ"])
    expect(glosses("Mis casitas")).toEqual(["YO", "CASA"])
  })

  test("formas de ser/estar/haber se omiten como las cópulas", () => {
    expect(glosses("Yo estaba feliz")).toEqual(["YO", "FELIZ"])
    expect(glosses("Fuimos amigos")).not.toContain("#FUIMOS")
    expect(glosses("Había comido")).toEqual(["COMER"])
  })

  test("se conservan los casos especiales", () => {
    expect(glosses("Yo como")).toEqual(["YO", "COMER"])
    expect(glosses("¿Cómo estás?")).toEqual(["COMO"])
    expect(glosses("No sé")).toEqual(["NO", "SABER"])
    expect(glosses("se va")).toEqual(["IR"])
  })

  test("ambigüedades por tilde propias del español peruano", () => {
    expect(glosses("Mi papá come papa")).toEqual(["YO", "PADRE", "COMER", "PAPA"])
    expect(glosses("Mis papás")).toEqual(["YO", "PADRE"])
    expect(glosses("Quiero un té")).toEqual(["QUERER", "TE"])
    expect(glosses("Te quiero mucho")).toEqual(["AMOR", "MUCHO"])
    expect(glosses("un bebé")).toEqual(["BEBE"])
    expect(glosses("No te entiendo todo lo que digo")).toEqual(["NO", "TU", "ENTENDER", "TODO", "DECIR"])
    expect(glosses("He comido")).toEqual(["COMER"])
    expect(glosses("Lo vi ayer")).toEqual(["VER", "AYER"])
    expect(glosses("Él es mi amigo")).toEqual(["EL-ELLA", "YO", "AMIGO"])
    expect(glosses("Agua por favor")).toEqual(["AGUA", "POR-FAVOR"])
    expect(glosses("entre amigos")).toEqual(["#ENTRE", "AMIGO"])
  })

  test("frases del léxico con la primera palabra conjugada", () => {
    const gloss = textToSigns("echar de menos").tokens[0]
    if (gloss?.type === "sign") expect(glosses("Echo de menos a mi familia")[0]).toBe(gloss.gloss)
  })
})
