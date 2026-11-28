import type { CaptureFrame } from "@senas/shared"
import { Hand, Radar } from "lucide-react"
import { useCallback, useState } from "react"
import { useSettings } from "../../../app/settings"
import { Badge, Card, CardHeader } from "../../../components/ui"
import { CameraView, useCamera, useHandTracking } from "../../camera"
import { useConversation } from "../../conversation/hooks/useConversation"
import { useSignsToText } from "../../conversation/hooks/useTranslation"
import { useAudioPlayer } from "../../speech/hooks/useAudioPlayer"
import { useSynthesize } from "../../speech/hooks/useSpeechMutations"
import { useLiveVector } from "../hooks/useLiveVector"
import { useMessageComposer } from "../hooks/useMessageComposer"
import { type Candidate, type RecognitionOutcome, useClassifyHand, useRecognizeSegment } from "../hooks/useRecognition"
import { useSegmenter } from "../hooks/useSegmenter"
import { FeatureVectorPanel } from "./FeatureVectorPanel"
import { LivePrediction } from "./LivePrediction"
import { MessageComposerView } from "./MessageComposerView"
import { RecognitionResult } from "./RecognitionResult"

const PHASE_LABEL = {
  idle: { text: "Esperando manos", tone: "neutral" },
  capturing: { text: "Capturando seña…", tone: "accent" },
  holding: { text: "Mano quieta", tone: "success" },
} as const

interface DeafPanelProps {
  /** Falso cuando la otra parte de la página está a la vista: se pausa la detección para ahorrar batería y evitar señas fantasma. */
  readonly active?: boolean
}

/** Parte de la persona sorda: cámara → reconocimiento → mensaje → voz. */
export function DeafPanel({ active = true }: DeafPanelProps) {
  const settings = useSettings()
  const { addMessage } = useConversation()
  const camera = useCamera()
  const tracking = useHandTracking(camera.videoRef, { enabled: camera.status === "active" && active })
  const live = useLiveVector(tracking.store)
  const composer = useMessageComposer()
  const recognize = useRecognizeSegment()
  const classifyHand = useClassifyHand()
  const toText = useSignsToText()
  const synth = useSynthesize()
  const player = useAudioPlayer()
  const [pending, setPending] = useState<RecognitionOutcome | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const { mutate: recognizeMutate } = recognize
  const onSegment = useCallback((frames: readonly CaptureFrame[]) => recognizeMutate(frames, { onSuccess: setPending }), [recognizeMutate])
  const segmenter = useSegmenter(tracking.store, {
    enabled: settings.autoSegment && tracking.status === "ready",
    onSegment,
  })

  const capture = () => {
    if (live.hand) classifyHand.mutate(live.hand, { onSuccess: setPending })
  }

  const accept = (c: Candidate) => {
    composer.add(c.kind, c.label)
    setPending(null)
  }

  const compose = () => {
    toText.mutate(composer.tokens, { onSuccess: (r) => composer.setSentence(r.text, true) })
  }

  const speak = async () => {
    setSpeaking(true)
    setError(null)
    try {
      let text = composer.sentence.trim()
      if (composer.tokens.length > 0 && (!text || composer.stale)) {
        text = (await toText.mutateAsync(composer.tokens)).text
      }
      if (!text) return
      let audioUrl: string | undefined
      try {
        audioUrl = URL.createObjectURL(await synth.mutateAsync(text))
      } catch {
        audioUrl = undefined
      }
      addMessage({ from: "deaf", text, signs: composer.tokens.map((t) => t.label), audioUrl })
      if (audioUrl && settings.autoplayAudio) void player.play(audioUrl)
      composer.clear()
    } catch (err) {
      setError(err)
    } finally {
      setSpeaking(false)
    }
  }

  const phase = PHASE_LABEL[segmenter.phase]
  const showViz = settings.showVectorization

  return (
    <Card tone="deaf" className="panel panel--deaf" aria-labelledby="deaf-title">
      <CardHeader
        id="deaf-title"
        icon={Hand}
        title="Persona sorda"
        subtitle="Seña frente a la cámara; se traduce a texto y voz."
        actions={
          settings.autoSegment && tracking.status === "ready" ? (
            <Badge tone={phase.tone} icon={Radar}>
              {phase.text}
            </Badge>
          ) : null
        }
      />

      <CameraView camera={camera} tracking={tracking} showOverlay={showViz} />
      {tracking.error && <p className="subtle">{tracking.error}</p>}

      <div className="deaf-grid">
        <LivePrediction prediction={live.prediction} onCapture={capture} capturing={classifyHand.isPending} canCapture={!!live.hand} />
        {showViz && <FeatureVectorPanel vector={live.vector} />}
      </div>

      {recognize.isPending && (
        <p className="subtle" aria-live="polite">
          Reconociendo seña…
        </p>
      )}
      {pending && <RecognitionResult outcome={pending} onAccept={accept} onDiscard={() => setPending(null)} />}

      <MessageComposerView
        composer={composer}
        onCompose={compose}
        composing={toText.isPending && !speaking}
        onSpeak={() => void speak()}
        speaking={speaking}
        error={error ?? toText.error ?? recognize.error}
      />
    </Card>
  )
}
