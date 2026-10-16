import { Eraser, MessageSquarePlus, Undo2, Volume2, WandSparkles } from "lucide-react"
import { Alert, Button, EmptyState, IconButton, Input, Tag } from "../../../components/ui"
import { errorMessage } from "../../../lib/api"
import type { MessageComposer } from "../hooks/useMessageComposer"

interface MessageComposerViewProps {
  readonly composer: MessageComposer
  readonly onCompose: () => void
  readonly composing: boolean
  readonly onSpeak: () => void
  readonly speaking: boolean
  readonly error: unknown
}

/** Fichas de señas reconocidas → frase → hablar. */
export function MessageComposerView({ composer, onCompose, composing, onSpeak, speaking, error }: MessageComposerViewProps) {
  const { tokens, sentence, stale } = composer
  const empty = tokens.length === 0
  return (
    <section className="composer" aria-labelledby="composer-title">
      <div className="row row--between">
        <h3 id="composer-title" className="section-title">
          <MessageSquarePlus size={16} aria-hidden="true" /> Mensaje en construcción
        </h3>
        <div className="row">
          <IconButton icon={Undo2} label="Quitar la última seña" size="sm" onClick={composer.undo} disabled={empty} />
          <IconButton icon={Eraser} label="Borrar mensaje" size="sm" onClick={composer.clear} disabled={empty && !sentence} />
        </div>
      </div>

      {empty ? (
        <EmptyState
          compact
          icon={MessageSquarePlus}
          title="Aún no hay señas"
          description="Acepta las señas reconocidas o captura letras para formar tu mensaje."
        />
      ) : (
        <ul className="composer__tokens" aria-label="Señas del mensaje" data-testid="composer-tokens">
          {tokens.map((t) => (
            <li key={t.id}>
              <Tag tone={t.kind === "word" ? "primary" : "deaf"} onRemove={() => composer.remove(t.id)} removeLabel={`Quitar ${t.label}`}>
                {t.label}
              </Tag>
            </li>
          ))}
        </ul>
      )}

      <div className="composer__sentence">
        <Input
          label="Frase en español"
          placeholder={empty ? "La frase aparecerá aquí" : "Pulsa «Componer frase» o escribe"}
          value={sentence}
          onChange={(e) => composer.setSentence(e.target.value)}
          fieldClassName="grow"
        />
      </div>
      {stale && sentence && !empty && <p className="subtle">Las señas cambiaron: vuelve a componer la frase.</p>}

      <div className="composer__actions">
        <Button variant="secondary" icon={WandSparkles} onClick={onCompose} loading={composing} disabled={empty}>
          Componer frase
        </Button>
        <Button icon={Volume2} onClick={onSpeak} loading={speaking} disabled={empty && !sentence.trim()}>
          Hablar y enviar
        </Button>
      </div>
      {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
    </section>
  )
}
