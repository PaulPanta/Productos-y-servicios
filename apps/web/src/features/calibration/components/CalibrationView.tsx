import { ALPHABET, type CaptureFrame, LEXICON } from "@senas/shared"
import { CircleDot, Database, RotateCcw, Save, SlidersHorizontal } from "lucide-react"
import { useState } from "react"
import { useSettings } from "../../../app/settings"
import { Alert, Button, Card, CardHeader, ProgressBar, Select, Slider, Tabs } from "../../../components/ui"
import { errorMessage } from "../../../lib/api"
import { CameraView, useCamera, useHandTracking } from "../../camera"
import { downsampleFrames } from "../../recognition/utils/segmentation"
import { type SampleRecorderPhase, useSampleRecorder } from "../hooks/useSampleRecorder"
import { useAddSample } from "../hooks/useSamples"
import { SampleList } from "./SampleList"

type Kind = "letter" | "word"
const KIND_TABS = [
  { id: "letter", label: "Letra" },
  { id: "word", label: "Palabra" },
] as const

const OPTIONS: Record<Kind, readonly string[]> = {
  letter: ALPHABET.map((l) => l.letter),
  word: LEXICON.map((s) => s.gloss),
}
const MIN_FRAMES = 5

const RECORD_LABEL: Record<SampleRecorderPhase, string> = {
  idle: "Grabar muestra",
  countdown: "Prepárate…",
  recording: "Grabando…",
}

export function CalibrationView() {
  const { showVectorization } = useSettings()
  const camera = useCamera()
  const tracking = useHandTracking(camera.videoRef, { enabled: camera.status === "active" })
  const [kind, setKind] = useState<Kind>("letter")
  const [label, setLabel] = useState<string>(OPTIONS.letter[0] ?? "A")
  const [seconds, setSeconds] = useState(2)
  const recorder = useSampleRecorder(tracking.store, seconds * 1000)
  const add = useAddSample()

  const changeKind = (k: Kind) => {
    setKind(k)
    setLabel(OPTIONS[k][0] ?? "")
    recorder.reset()
  }

  const save = (frames: readonly CaptureFrame[]) =>
    add.mutate({ label, kind, frames: downsampleFrames(frames, 90) }, { onSuccess: () => recorder.reset() })

  const ready = tracking.status === "ready"
  const busy = recorder.phase !== "idle"

  return (
    <div className="calibration">
      <Card className="calibration__recorder" aria-labelledby="calib-title">
        <CardHeader
          id="calib-title"
          icon={SlidersHorizontal}
          title="Grabar muestra personal"
          subtitle="Cada persona seña distinto: tus muestras tienen prioridad sobre las plantillas."
        />
        <CameraView camera={camera} tracking={tracking} showOverlay={showVectorization}>
          {recorder.phase === "countdown" && (
            <div className="camera-view__countdown" aria-live="assertive">
              {recorder.countdown}
            </div>
          )}
        </CameraView>

        <div className="calibration__controls">
          <Tabs idPrefix="calib-kind" items={KIND_TABS} value={kind} onChange={changeKind} label="Tipo de muestra" />
          <Select label={kind === "letter" ? "Letra" : "Palabra (glosa)"} value={label} onChange={(e) => setLabel(e.target.value)}>
            {OPTIONS[kind].map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
          <Slider label="Duración" min={1} max={4} step={0.5} value={seconds} onChange={setSeconds} format={(v) => `${v} s`} />
        </div>

        {recorder.phase === "recording" && <ProgressBar value={recorder.progress} label="Grabando muestra" tone="warning" />}

        <div className="row">
          <Button icon={CircleDot} variant="danger" onClick={recorder.record} disabled={!ready || busy} loading={busy}>
            {RECORD_LABEL[recorder.phase]}
          </Button>
          {!ready && <span className="subtle">Activa la cámara para grabar.</span>}
        </div>

        {recorder.frames && (
          <CapturedSample frames={recorder.frames} label={label} saving={add.isPending} onSave={save} onDiscard={recorder.reset} />
        )}
        {add.isError && <Alert tone="danger">{errorMessage(add.error)}</Alert>}
        {add.isSuccess && !recorder.frames && <Alert tone="success">Muestra guardada.</Alert>}
      </Card>

      <Card className="calibration__samples" aria-labelledby="samples-title">
        <CardHeader id="samples-title" icon={Database} title="Mis muestras" subtitle="Guardadas en el servidor local." />
        <SampleList />
      </Card>
    </div>
  )
}

interface CapturedSampleProps {
  readonly frames: readonly CaptureFrame[]
  readonly label: string
  readonly saving: boolean
  readonly onSave: (frames: readonly CaptureFrame[]) => void
  readonly onDiscard: () => void
}

function CapturedSample({ frames, label, saving, onSave, onDiscard }: CapturedSampleProps) {
  const enough = frames.length >= MIN_FRAMES
  return (
    <Alert
      tone={enough ? "success" : "warning"}
      title={enough ? `Muestra capturada: ${frames.length} frames con mano` : "Muy pocos frames con mano"}
      action={
        <>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={onDiscard}>
            Descartar
          </Button>
          <Button size="sm" icon={Save} onClick={() => onSave(frames)} loading={saving} disabled={!enough}>
            Guardar «{label}»
          </Button>
        </>
      }
    />
  )
}
