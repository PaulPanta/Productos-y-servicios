import { Ear, Languages } from "lucide-react"
import { type FormEvent, type KeyboardEvent, useState } from "react"
import { Alert, Button, Card, CardHeader, Kbd, TextArea } from "../../../components/ui"
import { ApiRequestError, errorMessage } from "../../../lib/api"
import { AvatarPlayer } from "../../avatar"
import { useConversation } from "../../conversation/hooks/useConversation"
import { useTextToSigns } from "../../conversation/hooks/useTranslation"
import { useRecorder } from "../hooks/useRecorder"
import { useTranscribe } from "../hooks/useSpeechMutations"
import { RecordControl } from "./RecordControl"

/** Columna de la persona oyente: voz/texto → señas en el avatar. */
export function HearingPanel() {
  const { avatar, playOnAvatar, addMessage } = useConversation()
  const [text, setText] = useState("")
  const recorder = useRecorder()
  const transcribe = useTranscribe()
  const toSigns = useTextToSigns()

  const translate = (value: string) => {
    const clean = value.trim()
    if (!clean) return
    toSigns.mutate(clean, {
      onSuccess: ({ tokens }) => {
        playOnAvatar(tokens, clean)
        addMessage({ from: "hearing", text: clean, tokens })
        setText("")
      },
    })
  }

  const onRecorded = (audio: Blob) => {
    transcribe.mutate(audio, {
      onSuccess: (res) => {
        setText(res.text)
        if (res.text.trim()) translate(res.text)
      },
    })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    translate(text)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      translate(text)
    }
  }

  return (
    <Card tone="hearing" className="panel panel--hearing" aria-labelledby="hearing-title">
      <CardHeader
        id="hearing-title"
        icon={Ear}
        title="Persona oyente"
        subtitle="Habla o escribe en español; el avatar lo interpreta en LSP."
      />

      <AvatarPlayer tokens={avatar.tokens} playId={avatar.playId} emptyHint="Habla o escribe un mensaje para verlo en señas." />

      <form className="hearing-input" onSubmit={onSubmit} aria-label="Mensaje de la persona oyente">
        <RecordControl recorder={recorder} onRecorded={onRecorded} busy={transcribe.isPending} />
        <TextArea
          label="Mensaje en español"
          placeholder="Ej.: Hola, ¿cómo estás? Me llamo Ana."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          hint={
            <>
              Puedes editar la transcripción antes de traducir. <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> para enviar.
            </>
          }
        />
        <div className="row row--between">
          {toSigns.data?.source === "local" ? <span className="subtle">Traducción local (servidor no disponible).</span> : <span />}
          <Button type="submit" icon={Languages} loading={toSigns.isPending} disabled={!text.trim()}>
            Traducir a señas
          </Button>
        </div>
        {transcribe.isError && (
          <Alert tone="danger" title="No se pudo transcribir el audio">
            {transcribe.error instanceof ApiRequestError && transcribe.error.status === 422
              ? "No se detectó voz en la grabación. Habla más cerca del micrófono o graba un poco más."
              : errorMessage(transcribe.error)}{" "}
            Puedes escribir el mensaje.
          </Alert>
        )}
        {toSigns.isError && <Alert tone="danger">{errorMessage(toSigns.error)}</Alert>}
      </form>
    </Card>
  )
}
