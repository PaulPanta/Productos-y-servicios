import { PageHeader } from "../components/PageHeader"
import { DictionaryView } from "../features/dictionary"

export default function DictionaryPage() {
  return (
    <div className="page">
      <PageHeader
        title="Diccionario"
        description="Señas de palabra y alfabeto dactilológico de la LSP. Pulsa sobre cualquier elemento para verlo en el avatar."
      />
      <DictionaryView />
    </div>
  )
}
