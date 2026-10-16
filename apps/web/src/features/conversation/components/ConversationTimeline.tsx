import { Ear, Hand, MessagesSquare, PlayCircle, Trash2, Volume2 } from "lucide-react"
import { Badge, Card, CardHeader, EmptyState, IconButton } from "../../../components/ui"
import { cx } from "../../../lib/cx"
import { useAudioPlayer } from "../../speech/hooks/useAudioPlayer"
import { useConversation } from "../hooks/useConversation"
import type { ConversationMessage } from "../utils/context"

const timeFmt = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit" })

/** Historial de la conversación entre la persona sorda y la oyente. */
export function ConversationTimeline() {
  const { messages, clear, playOnAvatar } = useConversation()
  const player = useAudioPlayer()

  return (
    <Card className="timeline" aria-labelledby="timeline-title">
      <CardHeader
        id="timeline-title"
        icon={MessagesSquare}
        title="Conversación"
        subtitle="Los mensajes de ambas personas aparecen aquí en orden."
        actions={messages.length > 0 ? <IconButton icon={Trash2} label="Borrar conversación" variant="ghost" onClick={clear} /> : null}
      />
      {messages.length === 0 ? (
        <EmptyState
          compact
          icon={MessagesSquare}
          title="La conversación está vacía"
          description="Envía un mensaje en señas o en voz para comenzar."
        />
      ) : (
        <ol className="timeline__list" aria-live="polite" data-testid="timeline">
          {messages.map((m) => (
            <MessageItem
              key={m.id}
              message={m}
              playing={!!m.audioUrl && player.playingUrl === m.audioUrl}
              onPlayAudio={() => m.audioUrl && void player.play(m.audioUrl)}
              onReplayAvatar={() => m.tokens && playOnAvatar(m.tokens, m.text)}
            />
          ))}
        </ol>
      )}
    </Card>
  )
}

interface MessageItemProps {
  readonly message: ConversationMessage
  readonly playing: boolean
  readonly onPlayAudio: () => void
  readonly onReplayAvatar: () => void
}

function MessageItem({ message, playing, onPlayAudio, onReplayAvatar }: MessageItemProps) {
  const deaf = message.from === "deaf"
  return (
    <li className={cx("message", deaf ? "message--deaf" : "message--hearing")}>
      <div className="message__meta">
        <Badge tone={deaf ? "deaf" : "hearing"} icon={deaf ? Hand : Ear}>
          {deaf ? "Persona sorda" : "Persona oyente"}
        </Badge>
        <time className="subtle" dateTime={new Date(message.createdAt).toISOString()}>
          {timeFmt.format(message.createdAt)}
        </time>
      </div>
      <div className="message__bubble">
        <p className="message__text">{message.text}</p>
        <MessageAction message={message} playing={playing} onPlayAudio={onPlayAudio} onReplayAvatar={onReplayAvatar} />
      </div>
      <MessageSigns message={message} />
    </li>
  )
}

function MessageAction({ message, playing, onPlayAudio, onReplayAvatar }: MessageItemProps) {
  if (message.from === "deaf") {
    return message.audioUrl ? (
      <IconButton icon={Volume2} label="Reproducir audio" size="sm" pressed={playing} onClick={onPlayAudio} />
    ) : null
  }
  return message.tokens?.length ? <IconButton icon={PlayCircle} label="Repetir en el avatar" size="sm" onClick={onReplayAvatar} /> : null
}

/** Glosas/letras asociadas al mensaje. */
const signsSummary = (message: ConversationMessage): string =>
  message.from === "deaf"
    ? (message.signs ?? []).join(" · ")
    : (message.tokens ?? []).map((t) => (t.type === "sign" ? t.gloss : t.letters.join("-"))).join(" · ")

function MessageSigns({ message }: { readonly message: ConversationMessage }) {
  const summary = signsSummary(message)
  return summary ? <p className="message__signs subtle mono">{summary}</p> : null
}
