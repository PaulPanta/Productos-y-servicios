import { cx } from "../../../lib/cx"

const BARS = 12
const BAR_IDS = Array.from({ length: BARS }, (_, i) => ({ id: `bar-${i}`, height: `${30 + (i / BARS) * 70}%`, threshold: i }))

/** Medidor de nivel de entrada: <meter> accesible + barras decorativas. */
export function LevelMeter({ level, active }: { readonly level: number; readonly active: boolean }) {
  const lit = Math.round(level * BARS)
  return (
    <div className={cx("level-meter", active && "level-meter--active")}>
      <meter className="sr-only" min={0} max={1} value={level} aria-label="Nivel del micrófono" />
      {BAR_IDS.map((bar) => (
        <span
          key={bar.id}
          aria-hidden="true"
          className={cx("level-meter__bar", bar.threshold < lit && "level-meter__bar--on")}
          style={{ height: bar.height }}
        />
      ))}
    </div>
  )
}
