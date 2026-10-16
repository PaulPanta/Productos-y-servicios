import { FEATURE_SIZE } from "@senas/shared"
import type { LucideIcon } from "lucide-react"
import { AudioLines, Binary, Cpu, Globe2, Hand, Languages, ScanEye, ShieldCheck, UserRound } from "lucide-react"
import { PageHeader } from "../components/PageHeader"
import { Alert, Card, CardHeader } from "../components/ui"
import { ModelStatusList } from "../features/status"

interface Step {
  readonly icon: LucideIcon
  readonly title: string
  readonly text: string
}

const SIGN_TO_TEXT: readonly Step[] = [
  {
    icon: ScanEye,
    title: "Detección",
    text: "MediaPipe HandLandmarker (2 manos, modo VIDEO, GPU con respaldo CPU) y PoseLandmarker lite para nariz y hombros, todo en el navegador.",
  },
  {
    icon: Binary,
    title: "Vectorización",
    text: `Cada mano se normaliza a 63 valores (21 puntos × xyz en el marco de la mano) y ${FEATURE_SIZE} características invariantes a escala, posición y espejo.`,
  },
  {
    icon: Hand,
    title: "Reconocimiento",
    text: "Vista previa de letra con k-NN local; los segmentos completos (al detenerse la mano) se envían al servidor, que analiza configuración, ubicación y movimiento.",
  },
  {
    icon: AudioLines,
    title: "Voz",
    text: "Las señas aceptadas se componen en una frase en español y se sintetizan como audio en el servidor.",
  },
]

const TEXT_TO_SIGN: readonly Step[] = [
  {
    icon: AudioLines,
    title: "Voz a texto",
    text: "El audio del micrófono (webm/opus) se transcribe en el servidor con un modelo Whisper.",
  },
  {
    icon: Languages,
    title: "Texto a glosas",
    text: "El texto se normaliza y se convierte en glosas LSP; las palabras sin seña se deletrean.",
  },
  {
    icon: UserRound,
    title: "Avatar",
    text: "Un avatar SVG ejecuta cada seña con su configuración, ubicación y movimiento, interpolando entre señas y resolviendo los brazos con IK de dos huesos.",
  },
]

function Steps({ steps }: { readonly steps: readonly Step[] }) {
  return (
    <ol className="steps">
      {steps.map(({ icon: Icon, title, text }) => (
        <li key={title} className="steps__item">
          <span className="steps__icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div>
            <p className="steps__title">{title}</p>
            <p className="subtle">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function AboutPage() {
  return (
    <div className="page">
      <PageHeader
        title="Acerca de Señas"
        description="Herramienta de apoyo a la comunicación entre personas sordas y oyentes. No sustituye a un intérprete certificado."
      />
      <div className="about-grid">
        <Card aria-labelledby="models-title">
          <CardHeader id="models-title" icon={Cpu} title="Modelos y estado del servidor" />
          <ModelStatusList />
        </Card>
        <Card aria-labelledby="variant-title">
          <CardHeader id="variant-title" icon={Globe2} title="Variante de lengua de señas" />
          <div className="stack">
            <p>
              No existe una lengua de señas universal: Perú (LSP), Colombia (LSC), Argentina (LSA), Chile (LSCh), México (LSM) y otros
              países tienen lenguas propias, con gramática y vocabulario distintos.
            </p>
            <Alert tone="info" title="Variante actual: LSP">
              Las señas y el alfabeto dactilológico corresponden a la Lengua de Señas Peruana. Son aproximaciones paramétricas que deben
              validarse con personas sordas e intérpretes.
            </Alert>
          </div>
        </Card>
        <Card aria-labelledby="s2t-title">
          <CardHeader id="s2t-title" icon={Hand} title="Señas → texto y voz" />
          <Steps steps={SIGN_TO_TEXT} />
        </Card>
        <Card aria-labelledby="t2s-title">
          <CardHeader id="t2s-title" icon={Languages} title="Voz o texto → señas" />
          <Steps steps={TEXT_TO_SIGN} />
        </Card>
        <Card aria-labelledby="privacy-title" className="about-grid__wide">
          <CardHeader id="privacy-title" icon={ShieldCheck} title="Privacidad" />
          <p>
            El video nunca sale del navegador: sólo se envían coordenadas numéricas de las manos. El audio grabado se envía al servidor
            local únicamente para transcribirlo.
          </p>
        </Card>
      </div>
    </div>
  )
}
