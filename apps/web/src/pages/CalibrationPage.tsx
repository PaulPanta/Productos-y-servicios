import { PageHeader } from "../components/PageHeader"
import { CalibrationView } from "../features/calibration"
import { BackendAlert } from "../features/status"

export default function CalibrationPage() {
  return (
    <div className="page">
      <PageHeader
        title="Calibración"
        description="Graba tus propias muestras de letras y palabras. El reconocimiento les da prioridad sobre las plantillas genéricas."
      />
      <BackendAlert />
      <CalibrationView />
    </div>
  )
}
