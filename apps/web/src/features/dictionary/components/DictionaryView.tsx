import { type LexiconEntry, type SignCategory, type SignToken, spellWord } from "@senas/shared"
import { BookOpen, CaseSensitive, ChevronsDown, Search, SpellCheck2 } from "lucide-react"
import { type FormEvent, useMemo, useState } from "react"
import { Alert, Badge, Button, Card, CardHeader, Input, Select, Spinner, TabPanel, Tabs } from "../../../components/ui"
import type { AlphabetEntry } from "../../../lib/api"
import { AvatarPlayer } from "../../avatar"
import { useAlphabet, useLexicon } from "../hooks/useDictionaryData"
import { categoryCounts, filterLexicon, LOCAL_ALPHABET, LOCAL_LEXICON } from "../utils/lexicon"
import { AlphabetGrid } from "./AlphabetGrid"
import { LexiconList } from "./LexiconList"

type DictTab = "words" | "alphabet"

const TABS = [
  { id: "words", label: "Palabras", icon: BookOpen },
  { id: "alphabet", label: "Alfabeto", icon: CaseSensitive },
] as const

const NO_ENTRIES: readonly LexiconEntry[] = []
const NO_LETTERS: readonly AlphabetEntry[] = []
/** Tarjetas que se renderizan por página (el léxico tiene cientos de señas). */
const PAGE_SIZE = 60

interface Preview {
  readonly tokens: readonly SignToken[]
  readonly id: number
  readonly key: string
  readonly title: string
}

type ShowPreview = (tokens: readonly SignToken[], key: string, title: string) => void

/** Datos del servidor o, si falla, los del paquete compartido. */
const withFallback = <T,>(data: readonly T[] | undefined, isError: boolean, local: readonly T[], empty: readonly T[]) =>
  data && data.length > 0 ? data : isError ? local : empty

export function DictionaryView() {
  const lexicon = useLexicon()
  const [tab, setTab] = useState<DictTab>("words")
  const [preview, setPreview] = useState<Preview>({ tokens: [], id: 0, key: "", title: "" })
  const total = withFallback(lexicon.data, lexicon.isError, LOCAL_LEXICON, NO_ENTRIES).length

  const show: ShowPreview = (tokens, key, title) => setPreview((p) => ({ tokens, key, title, id: p.id + 1 }))

  return (
    <div className="dictionary">
      <Card className="dictionary__browser" aria-labelledby="dict-title">
        <CardHeader
          id="dict-title"
          icon={BookOpen}
          title="Diccionario LSP"
          subtitle="Busca una seña o letra y pulsa sobre ella para verla en el avatar."
          actions={<Badge tone="primary">{total} señas</Badge>}
        />
        <Tabs idPrefix="dict" items={TABS} value={tab} onChange={setTab} label="Secciones del diccionario" />
        {tab === "words" ? <WordsPanel selected={preview.key} onShow={show} /> : <AlphabetPanel selected={preview.key} onShow={show} />}
      </Card>

      <Card as="aside" className="dictionary__preview" aria-labelledby="preview-title">
        <CardHeader id="preview-title" title={preview.title || "Vista previa"} subtitle="Avatar de referencia (LSP)." level={2} />
        <AvatarPlayer tokens={preview.tokens} playId={preview.id} emptyHint="Elige una seña o letra para verla." />
      </Card>
    </div>
  )
}

interface PanelProps {
  readonly selected: string
  readonly onShow: ShowPreview
}

function WordsPanel({ selected, onShow }: PanelProps) {
  const lexicon = useLexicon()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<SignCategory | "all">("all")
  const entries = withFallback(lexicon.data, lexicon.isError, LOCAL_LEXICON, NO_ENTRIES)
  const filtered = useMemo(() => filterLexicon(entries, query, category), [entries, query, category])
  const categories = useMemo(() => categoryCounts(entries), [entries])

  const selectEntry = (e: LexiconEntry) => onShow([{ type: "sign", word: e.words[0] ?? e.gloss, gloss: e.gloss }], e.gloss, e.gloss)

  return (
    <TabPanel idPrefix="dict" value="words" className="stack">
      <Input
        label="Buscar seña"
        hideLabel
        type="search"
        icon={Search}
        placeholder="Buscar: hola, gracias, familia…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Select label="Categoría" value={category} onChange={(e) => setCategory(e.target.value as SignCategory | "all")}>
        <option value="all">Todas ({entries.length})</option>
        {categories.map((c) => (
          <option key={c.category} value={c.category}>
            {c.label} ({c.count})
          </option>
        ))}
      </Select>
      {lexicon.isError && <Alert tone="warning">Servidor sin conexión: se muestra el léxico local.</Alert>}
      {lexicon.isPending ? (
        <Spinner label="Cargando léxico" />
      ) : (
        <>
          <p className="subtle" aria-live="polite">
            {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
          </p>
          {/* La key reinicia la paginación cuando cambia el filtro. */}
          <PagedLexiconList key={`${query}|${category}`} entries={filtered} selected={selected} onSelect={selectEntry} />
        </>
      )}
    </TabPanel>
  )
}

interface PagedLexiconListProps {
  readonly entries: readonly LexiconEntry[]
  readonly selected: string
  readonly onSelect: (e: LexiconEntry) => void
}

function PagedLexiconList({ entries, selected, onSelect }: PagedLexiconListProps) {
  const [limit, setLimit] = useState(PAGE_SIZE)
  const visible = useMemo(() => entries.slice(0, limit), [entries, limit])
  const remaining = entries.length - visible.length
  return (
    <>
      <LexiconList entries={visible} selected={selected} onSelect={onSelect} />
      {remaining > 0 && (
        <Button variant="secondary" icon={ChevronsDown} onClick={() => setLimit((l) => l + PAGE_SIZE)}>
          Mostrar más ({remaining} restantes)
        </Button>
      )}
    </>
  )
}

function AlphabetPanel({ selected, onShow }: PanelProps) {
  const alphabet = useAlphabet()
  const [spell, setSpell] = useState("")
  const letters = withFallback(alphabet.data, alphabet.isError, LOCAL_ALPHABET, NO_LETTERS)

  const selectLetter = (l: string) => onShow([{ type: "fingerspell", word: l, letters: [l] }], l, `Letra ${l}`)
  const onSpell = (ev: FormEvent) => {
    ev.preventDefault()
    const word = spell.trim()
    const ls = spellWord(word)
    if (ls.length > 0) onShow([{ type: "fingerspell", word, letters: ls }], `spell:${word}`, `Deletreo: ${word}`)
  }

  return (
    <TabPanel idPrefix="dict" value="alphabet" className="stack">
      <form className="spell-form" onSubmit={onSpell}>
        <Input
          label="Deletrear una palabra"
          placeholder="Escribe un nombre, p. ej. Ximena"
          value={spell}
          onChange={(e) => setSpell(e.target.value)}
          fieldClassName="grow"
        />
        <Button type="submit" icon={SpellCheck2} disabled={!spell.trim()}>
          Deletrear
        </Button>
      </form>
      {alphabet.isError && <Alert tone="warning">Servidor sin conexión: se muestra el alfabeto local.</Alert>}
      {alphabet.isPending ? (
        <Spinner label="Cargando alfabeto" />
      ) : (
        <AlphabetGrid letters={letters} selected={selected} onSelect={selectLetter} />
      )}
    </TabPanel>
  )
}
