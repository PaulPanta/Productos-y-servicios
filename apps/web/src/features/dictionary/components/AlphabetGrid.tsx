import { getLetter } from "@senas/shared"
import type { AlphabetEntry } from "../../../lib/api"
import { cx } from "../../../lib/cx"
import { HandGlyph } from "../../avatar"

interface AlphabetGridProps {
  readonly letters: readonly AlphabetEntry[]
  readonly selected: string | null
  readonly onSelect: (letter: string) => void
}

const MOTION_HINT: Record<string, string> = {
  j: "traza una J",
  z: "traza una Z",
  wave: "con vaivén",
  down: "baja",
  twist: "con giro",
  up: "sube",
}

export function AlphabetGrid({ letters, selected, onSelect }: AlphabetGridProps) {
  return (
    <ul className="alphabet-grid" data-testid="alphabet-grid">
      {letters.map((l) => {
        const shape = getLetter(l.letter)?.shape.id
        const dynamic = l.motion !== "none"
        return (
          <li key={l.letter}>
            <button
              type="button"
              className={cx("alphabet-card", selected === l.letter && "alphabet-card--selected")}
              onClick={() => onSelect(l.letter)}
              aria-pressed={selected === l.letter}
              aria-label={`Letra ${l.letter}${dynamic ? `, dinámica (${MOTION_HINT[l.motion] ?? l.motion})` : ""}`}
            >
              {shape && <HandGlyph shape={shape} size={56} />}
              <span className="alphabet-card__letter">{l.letter}</span>
              {dynamic && <span className="alphabet-card__motion">{MOTION_HINT[l.motion] ?? l.motion}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
