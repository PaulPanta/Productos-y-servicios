import { Mic, MicOff, Square } from "lucide-react"
import { Alert, Button } from "../../../components/ui"
import type { Recorder } from "../hooks/useRecorder"
import { LevelMeter } from "./LevelMeter"

interface RecordControlProps {
  readonly recorder: Recorder
  readonly onRecorded: (audio: Blob) => void
  readonly busy?: boolean
  readonly disabled?: boolean
}

const formatTime = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Botón de grabar/detener con medidor de nivel en vivo. */
export function RecordControl({ recorder, onRecorded, busy, disabled }: RecordControlProps) {
  const recording = recorder.status === "recording"
  const blocked = recorder.status === "denied" || recorder.status === "unavailable"

  const toggle = async () => {
    if (recording) {
      const blob = await recorder.stop()
      if (blob) onRecorded(blob)
    } else {
      await recorder.start()
    }
  }

  return (
    <div className="record-control">
      <div className="record-control__row">
        <Button
          variant={recording ? "danger" : "primary"}
          size="lg"
          icon={recording ? Square : blocked ? MicOff : Mic}
          loading={recorder.status === "requesting" || busy}
          disabled={disabled}
          onClick={() => void toggle()}
          aria-pressed={recording}
          className="record-control__btn"
        >
          {recording ? "Detener" : busy ? "Transcribiendo…" : "Hablar"}
        </Button>
        <LevelMeter level={recorder.level} active={recording} />
        <span className="record-control__time mono" aria-live="off">
          {recording ? formatTime(recorder.elapsedMs) : ""}
        </span>
      </div>
      {recorder.error && <Alert tone="warning">{recorder.error}</Alert>}
    </div>
  )
}
