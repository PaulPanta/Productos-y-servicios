import { getSign, type LexiconEntry, type SignCategory } from "@senas/shared"
import { Hand, Search, Users } from "lucide-react"
import { Badge, EmptyState } from "../../../components/ui"
import { cx } from "../../../lib/cx"
import { HandGlyph } from "../../avatar"
import { CATEGORY_LABEL, LOCATION_LABEL, MOTION_LABEL } from "../utils/lexicon"

interface LexiconListProps {
  readonly entries: readonly LexiconEntry[]
  readonly selected: string | null
  readonly onSelect: (entry: LexiconEntry) => void
}

export function LexiconList({ entries, selected, onSelect }: LexiconListProps) {
  if (entries.length === 0) {
    return <EmptyState icon={Search} title="Sin resultados" description="Prueba con otra palabra o elige otra categoría." />
  }
  return (
    <ul className="lexicon-list" data-testid="lexicon-list">
      {entries.map((e) => {
        const shape = getSign(e.gloss)?.dominant.shape
        const isSelected = selected === e.gloss
        return (
          <li key={e.gloss}>
            <button
              type="button"
              className={cx("lexicon-card", isSelected && "lexicon-card--selected")}
              onClick={() => onSelect(e)}
              aria-pressed={isSelected}
              aria-label={`Ver la seña ${e.gloss} en el avatar`}
            >
              <span className="lexicon-card__glyph" aria-hidden="true">
                {shape ? <HandGlyph shape={shape} size={52} /> : <Hand size={28} />}
              </span>
              <span className="lexicon-card__body">
                <span className="lexicon-card__gloss">{e.gloss}</span>
                <span className="lexicon-card__words">{e.words.join(", ")}</span>
                <span className="lexicon-card__desc">{e.description}</span>
                <span className="lexicon-card__badges">
                  <Badge tone="primary">{CATEGORY_LABEL[e.category as SignCategory] ?? e.category}</Badge>
                  <Badge>{LOCATION_LABEL[e.location] ?? e.location}</Badge>
                  <Badge>{MOTION_LABEL[e.motion] ?? e.motion}</Badge>
                  {e.twoHanded && (
                    <Badge tone="accent" icon={Users}>
                      2 manos
                    </Badge>
                  )}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
