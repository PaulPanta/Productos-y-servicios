import type { SignToken } from "@senas/shared"
import { Hand, Pause, Play, RotateCcw } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { IconButton, ProgressBar, Slider, Tag } from "../../../components/ui"
import { cx } from "../../../lib/cx"
import { useAvatarPlayback } from "../hooks/useAvatarPlayback"
import { type AvatarRenderer, useAvatarRenderer } from "../three/AvatarStage3D"
import { type AvatarClock, createAvatarClock } from "../three/clock"
import { type AvatarCaption, buildTimeline } from "../utils/timeline"
import { AvatarFigure } from "./AvatarFigure"

interface AvatarPlayerProps {
  readonly tokens: readonly SignToken[]
  /** Cambia para volver a reproducir desde cero (p. ej. un contador). */
  readonly playId: number | string
  readonly autoPlay?: boolean
  readonly emptyHint?: string
  readonly className?: string
}

/** Claves estables por contenido + número de aparición (A1, N1, A2…), sin depender sólo del índice. */
const occurrenceKeys = <T,>(items: readonly T[], idOf: (item: T) => string) => {
  const seen = new Map<string, number>()
  return items.map((item, position) => {
    const id = idOf(item)
    const n = (seen.get(id) ?? 0) + 1
    seen.set(id, n)
    return { key: `${id}#${n}`, item, position }
  })
}

const letterKeys = (letters: readonly string[]) =>
  occurrenceKeys(letters, (l) => l).map(({ key, item, position }) => ({ key, letter: item, position }))

const tokenId = (t: SignToken) => (t.type === "sign" ? `s:${t.gloss}` : `f:${t.word}`)

const formatSpeed = (v: number) => `${v.toFixed(2).replace(/0$/, "")}×`

/** Avatar con controles (reproducir/pausar, repetir, velocidad) y subtítulos de glosas/letras. */
export function AvatarPlayer({ tokens, playId, autoPlay = true, emptyHint, className }: AvatarPlayerProps) {
  const [speed, setSpeed] = useState(1)
  // Reloj compartido: el escenario (con `key`) lo publica y el avatar 3D (persistente) lo lee.
  const [clock] = useState(createAvatarClock)
  const renderer = useAvatarRenderer(clock)
  return (
    <div className={cx("avatar-player", className)}>
      {renderer.element}
      <AvatarStage
        key={playId}
        tokens={tokens}
        autoPlay={autoPlay}
        speed={speed}
        onSpeedChange={setSpeed}
        emptyHint={emptyHint}
        clock={clock}
        renderer={renderer}
      />
    </div>
  )
}

interface AvatarStageProps {
  readonly tokens: readonly SignToken[]
  readonly autoPlay: boolean
  readonly speed: number
  readonly onSpeedChange: (v: number) => void
  readonly emptyHint?: string
  readonly clock: AvatarClock
  readonly renderer: AvatarRenderer
}

function AvatarStage({ tokens, autoPlay, speed, onSpeedChange, emptyHint, clock, renderer }: AvatarStageProps) {
  const timeline = useMemo(() => buildTimeline(tokens), [tokens])
  const playback = useAvatarPlayback(timeline, { speed, autoPlay })
  const { frame, playing } = playback
  const caption = frame.caption
  const hasTokens = tokens.length > 0
  const { timeMs } = playback

  useEffect(() => {
    clock.timeline = timeline
    clock.timeMs = timeMs
  }, [clock, timeline, timeMs])

  return (
    <>
      {renderer.show2d && (
        <div className="avatar-player__stage" data-playing={playing || undefined} {...renderer.panel2d}>
          <AvatarFigure frame={frame} title={caption ? `Avatar señando ${caption.label}` : "Avatar en reposo"} />
        </div>
      )}

      <div className="avatar-caption" data-testid="avatar-caption" aria-live="polite">
        {hasTokens ? (
          <CaptionText caption={caption} finished={playback.finished} />
        ) : (
          <p className="avatar-caption__hint">
            <Hand size={16} aria-hidden="true" /> {emptyHint ?? "Escribe o habla para ver la traducción en señas."}
          </p>
        )}
        <ProgressBar value={frame.progress} label="Progreso de la animación" tone="accent" />
        {hasTokens && <TokenTrack tokens={tokens} caption={caption} />}
      </div>

      <div className="avatar-controls">
        <IconButton
          icon={playing ? Pause : Play}
          label={playing ? "Pausar" : "Reproducir"}
          variant="primary"
          onClick={playing ? playback.pause : playback.play}
          disabled={!hasTokens}
        />
        <IconButton icon={RotateCcw} label="Repetir desde el inicio" variant="secondary" onClick={playback.replay} disabled={!hasTokens} />
        <Slider
          className="avatar-controls__speed"
          label="Velocidad"
          min={0.5}
          max={1.5}
          step={0.25}
          value={speed}
          onChange={onSpeedChange}
          format={formatSpeed}
        />
      </div>
    </>
  )
}

function CaptionText({ caption, finished }: { readonly caption: AvatarCaption | null; readonly finished: boolean }) {
  if (!caption) {
    return <p className="avatar-caption__hint">{finished ? "Traducción terminada. Pulsa repetir para verla otra vez." : "Preparando…"}</p>
  }
  return (
    <p className="avatar-caption__current">
      <span className="avatar-caption__label" data-testid="avatar-current-label">
        {caption.label}
      </span>
      <span className="avatar-caption__meta">
        {caption.kind === "letter" ? `deletreo de «${caption.word}»` : `seña · «${caption.word}»`}
      </span>
    </p>
  )
}

function TokenTrack({ tokens, caption }: { readonly tokens: readonly SignToken[]; readonly caption: AvatarCaption | null }) {
  return (
    <ol className="avatar-tokens" aria-label="Secuencia de señas">
      {occurrenceKeys(tokens, tokenId).map(({ key, item: token, position }) => {
        const active = caption?.tokenIndex === position
        return (
          <li key={key}>
            {token.type === "sign" ? (
              <Tag tone="primary" active={active}>
                {token.gloss}
              </Tag>
            ) : (
              <Tag tone="neutral" active={active}>
                {letterKeys(token.letters).map(({ key, letter, position }) => (
                  <span
                    key={key}
                    className={cx("avatar-tokens__letter", active && caption?.letterIndex === position && "avatar-tokens__letter--on")}
                  >
                    {letter}
                  </span>
                ))}
              </Tag>
            )}
          </li>
        )
      })}
    </ol>
  )
}
