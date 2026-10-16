# Señas: traductor LSP ↔ español

Aplicación web bidireccional para que una persona sorda o muda y una persona oyente conversen:

- **Señas → texto + voz.** La persona sorda seña frente a la cámara. El navegador extrae los
  landmarks de las manos con MediaPipe, los muestra como vectores sobre el video (se puede
  desactivar) y los reconoce. El resultado se convierte en texto y en audio sintetizado.
- **Voz / texto → señas.** La persona oyente habla o escribe. Whisper transcribe el audio, el texto
  se traduce a glosas de LSP y un **avatar 3D** (personaje anime VRM) las seña. Las palabras que no
  están en el léxico se deletrean con el alfabeto manual.

La variante soportada es la **Lengua de Señas Peruana (LSP)**. Cada país de Latinoamérica tiene su
propia lengua de señas; la arquitectura permite agregar otras variantes con nuevas plantillas y
muestras de calibración.

> El informe técnico completo (modelos evaluados, resultados, pruebas y capturas) está en
> [docs/INFORME.md](docs/INFORME.md).

## Requisitos

| Herramienta | Versión probada | Para qué |
|---|---|---|
| [Bun](https://bun.sh) | 1.4.x | Gestor de paquetes, runtime del backend y tests |
| Node.js | 24.x | Ejecutar Playwright |
| ffmpeg | cualquiera reciente | Decodificar el audio del micrófono en el backend |
| Chromium o Chrome | reciente | La app usa WebGL, getUserMedia y WebAssembly |
| Conexión a internet (primer arranque) | — | Descarga de modelos (ver abajo) |

Hardware: no se necesita GPU; todo corre en CPU. Para los modelos de voz se recomiendan unos 2 GB de
RAM libre.

Para instalar ffmpeg en Ubuntu o Debian: `sudo apt install ffmpeg`. En macOS: `brew install ffmpeg`.

## Instalación

```bash
git clone <repo> lenguaje-senas && cd lenguaje-senas
bun install                       # instala TODOS los workspaces (shared, api, web)
cd apps/web && npx playwright install chromium && cd ../..   # solo si vas a correr e2e
```

## Ejecutar

```bash
bun run dev          # levanta API (http://localhost:3001) y web (http://localhost:5173)
```

También se pueden levantar por separado con `bun run dev:api` y `bun run dev:web`. Abre
**http://localhost:5173** y da permiso de cámara y micrófono.

El primer uso de voz descarga los modelos de Hugging Face (unos 190 MB) en `apps/api/.cache/models`.
Esto tarda unos 15 s y después quedan en caché. Para precargarlos, usa el botón «Precalentar modelos»
del aviso de estado de la app, o ejecuta:

```bash
curl -X POST http://localhost:3001/api/speech/warmup
```

Los modelos de MediaPipe (unos 14 MB) y su wasm se cargan desde CDN en el navegador.

### Variables de entorno del backend (opcionales)

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `PORT` | `3001` | Puerto HTTP |
| `CORS_ORIGIN` | `http://localhost:5173` | Origen permitido |
| `DATA_DIR` | `./data` | Dónde se guardan las muestras de calibración (`samples.json`) |
| `MODELS_CACHE` | `./.cache/models` | Caché de modelos de Hugging Face |
| `STT_MODEL` / `STT_DTYPE` | `onnx-community/whisper-base` / `q8` | Modelo voz → texto |
| `TTS_MODEL` / `TTS_DTYPE` | `Xenova/mms-tts-spa` / `fp32` | Modelo texto → voz |
| `FFMPEG_PATH` | `ffmpeg` | Ruta de ffmpeg |

## Calidad: lint, tipos y tests

```bash
bun run lint         # Biome (formato + lint) en front, back y shared: 0 errores, 0 avisos
bun run lint:fix     # aplica las correcciones automáticas de Biome
bun run typecheck    # tsc en los 3 paquetes
bun run test         # unit tests: bun test (shared, api) + vitest (web)
bun run e2e          # Playwright con la API simulada (36 pruebas)
bun run e2e:real     # Playwright con backend REAL, modelos reales y una mano real como cámara
bun run test:models  # integración real Whisper + MMS-TTS en el backend
bun run check        # lint + typecheck + tests
```

`e2e:real` levanta el backend por su cuenta y genera, con ffmpeg, un video de cámara falsa a partir
de la foto de una mano (`apps/web/e2e/fixtures/mano-v.jpg`).

## Estructura del monorepo

```
apps/
  api/   Backend Bun + Elysia + Effect, organizado por módulos
         src/modules/{health, signs, translation, speech}
  web/   Frontend React 19 + Vite + React Query + lucide-react
         src/features/{camera, recognition, speech, avatar, conversation, dictionary, calibration, status}
         src/components/ui   componentes reutilizables (Button, Card, Switch, Tabs, ...)
         public/models/      avatar VRM y su licencia
packages/
  shared/  Dominio compartido sin dependencias: geometría de la mano, configuraciones manuales,
           alfabeto y léxico LSP, vectorización, clasificador k-NN, secuencias, traductor ES↔LSP
docs/
  INFORME.md   resultados, requisitos, modelos y detalles técnicos
  capturas/    capturas generadas por Playwright
```

## Licencias de terceros

| Componente | Licencia | Nota |
|---|---|---|
| Avatar `VRM1_Constraint_Twist_Sample` (pixiv) | VRM Public License 1.0 | Permite redistribución y uso comercial; ver `apps/web/public/models/LICENSE-MODEL.md` |
| Whisper (`onnx-community/whisper-base`) | MIT | |
| MMS-TTS (`Xenova/mms-tts-spa`, Meta) | **CC-BY-NC-4.0** | **Solo uso no comercial.** Para uso comercial, cambia `TTS_MODEL` (ver el informe) |
| MediaPipe Hand/Pose Landmarker | Apache-2.0 | |
