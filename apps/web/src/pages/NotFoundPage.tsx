import { MapPinOff } from "lucide-react"
import { Link } from "react-router-dom"
import { EmptyState } from "../components/ui"

export default function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState
        icon={MapPinOff}
        title="Página no encontrada"
        description="La dirección que buscas no existe."
        action={
          <Link to="/" className="ui-btn ui-btn--primary ui-btn--md">
            Volver a la conversación
          </Link>
        }
      />
    </div>
  )
}
