import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { App } from "./app/App"
import "./styles/tokens.css"
import "./styles/base.css"
import "./styles/ui.css"
import "./styles/layout.css"
import "./styles/features.css"

const root = document.getElementById("root")
if (!root) throw new Error("No se encontró #root")

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
