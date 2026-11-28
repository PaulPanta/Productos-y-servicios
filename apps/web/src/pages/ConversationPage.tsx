import { useState } from "react"
import { useSettings } from "../app/settings"
import { PageHeader } from "../components/PageHeader"
import { Switch } from "../components/ui"
import { ConversationTimeline, type ConversationView, PersonSlider } from "../features/conversation"
import { DeafPanel } from "../features/recognition"
import { HearingPanel } from "../features/speech/components/HearingPanel"
import { BackendAlert } from "../features/status"

export default function ConversationPage() {
  const settings = useSettings()
  const [view, setView] = useState<ConversationView>("deaf")
  return (
    <div className="page page--conversation">
      <PageHeader
        title="Conversación"
        description={
          <>
            Traducción bidireccional entre <strong>Lengua de Señas Peruana (LSP)</strong> y español. Cada país tiene su propia lengua de
            señas; LSP es la variante actual.
          </>
        }
      />
      <PersonSlider
        view={view}
        onViewChange={setView}
        deaf={<DeafPanel active={view === "deaf"} />}
        hearing={<HearingPanel />}
        intro={
          <>
            <fieldset className="settings-bar" aria-label="Preferencias de la conversación">
              <Switch
                checked={settings.showVectorization}
                onChange={(v) => settings.update({ showVectorization: v })}
                label="Visualizar vectorización"
                description="Esqueleto de la mano y vector numérico"
              />
              <Switch
                checked={settings.autoplayAudio}
                onChange={(v) => settings.update({ autoplayAudio: v })}
                label="Audio automático"
                description="Reproducir la voz al enviar"
              />
              <Switch
                checked={settings.autoSegment}
                onChange={(v) => settings.update({ autoSegment: v })}
                label="Segmentación automática"
                description="Reconocer al detenerse la mano"
              />
            </fieldset>
            <BackendAlert />
          </>
        }
      />
      <ConversationTimeline />
    </div>
  )
}
