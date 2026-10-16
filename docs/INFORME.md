# Informe técnico: Señas, traductor LSP ↔ español

Fecha: 2026-10-04 · Monorepo `lenguaje-senas` (Bun workspaces) · Variante: Lengua de Señas Peruana (LSP)

---

## 1. Requerimiento y alcance

> «La persona muda o sordomuda se comunica mediante lenguaje de señas y la app reconoce los gestos de
> las manos y los traduce a texto y audio. Es bidireccional: la otra persona responde hablando y la
> app lo traduce a lenguaje de señas mediante un avatar (solo español de Latinoamérica).»

| # | Requisito | Estado | Dónde |
|---|---|---|---|
| R1 | Reconocer señas de la mano desde la cámara | ✅ | `features/camera`, `features/recognition`, `packages/shared` |
| R2 | Traducir señas a texto escrito | ✅ | `POST /api/signs/recognize`, `POST /api/translate/signs-to-text` |
| R3 | Traducir señas a audio | ✅ | `POST /api/speech/synthesize` (MMS-TTS) |
| R4 | Bidireccional: voz → texto | ✅ | `POST /api/speech/transcribe` (Whisper) |
| R5 | Texto → señas con un avatar | ✅ | Avatar **3D VRM** (personaje anime) con 2D SVG de respaldo |
| R6 | Español de Latinoamérica (proyecto para Perú) | ✅ | Variante LSP; arquitectura preparada para otras variantes |
| R7 | Analizar modelos preentrenados en Hugging Face | ✅ | Sección 3 |
| R8 | Ver la vectorización de las señas sobre el video y poder desactivarla | ✅ | Interruptor «Visualizar vectorización» |
| R9 | Audio con modelos open source | ✅ | Whisper (MIT) y MMS-TTS (CC-BY-NC) en ONNX |
| R10 | Monorepo con back y front | ✅ | `apps/api`, `apps/web`, `packages/shared` |
| R11 | React, React Query (`useQuery`), React Doctor, componentes reutilizables, solo íconos lucide | ✅ | React Doctor: 64 → 88/100 |
| R12 | Elysia + Effect, lógica por módulos | ✅ | `apps/api/src/modules/*` |
| R13 | Tests unitarios y Playwright | ✅ | 260 unitarios + 39 e2e (sección 7) |
| R14 | Diseño responsive | ✅ | Probado a 1440, 834, 390 y 360 px |
| R15 | Biome en front y back, sin errores | ✅ | `bun run lint`: 0 errores, 0 avisos |
| R16 | README de instalación y ejecución | ✅ | `README.md` en la raíz |

---

## 2. Arquitectura

```
┌──────────────────────── Navegador (apps/web) ───────────────────────────┐
│ Cámara ─► MediaPipe HandLandmarker + PoseLandmarker (WASM/GPU)          │
│            │ 21 landmarks × mano, nariz/hombros                         │
│            ├─► Overlay de esqueleto + panel de vectores (63 + 29)  [on/off]
│            ├─► k-NN local (vista previa de letra, tiempo real)          │
│            └─► Segmentador (mano quieta 600 ms / ausente 300 ms)        │
│                    │ secuencia de frames                                │
│ Micrófono ─► MediaRecorder (webm/opus)                                  │
│ Avatar 3D (three.js + three-vrm) ◄─ timeline puro ◄─ tokens de señas    │
└──────────────┬──────────────────────────────────────────▲──────────────┘
               │ /api (React Query)                         │
┌──────────────▼──────── Backend (apps/api: Elysia + Effect) ┴─────────────┐
│ signs        k-NN + reconocimiento de secuencias + calibración (JSON)   │
│ translation  español ⇄ glosas LSP (frases, cópulas, él/el, ñ, números)  │
│ speech       ffmpeg → Whisper (STT) · MMS-TTS (TTS) → WAV               │
│ health       ModelRegistry: estado y licencia de cada modelo            │
└──────────────────────────────────────────────────────────────────────────┘
          packages/shared: dominio puro, compartido por front y back
```

**Lo que se compartió y por qué.** El mismo modelo paramétrico de la mano (`handshapes.ts`) genera las
plantillas del clasificador **y** las poses del avatar, así que reconocer una seña y producirla usan
la misma definición. El traductor ES ⇄ LSP (`translation/`) también vive en `shared`: el backend lo
expone por HTTP y el frontend lo usa como respaldo sin servidor, de modo que ambos caminos dan el
mismo resultado.

### Backend: Elysia + Effect

- **Servicios:** cada uno es un `Context.Tag` con su `Layer` (AppConfig, ModelRegistry,
  HealthService, SampleStore, SignsService, TranslationService, AudioDecoder, SpeechToText,
  TextToSpeech). La lógica está escrita con `Effect.gen`.
- **Errores:** son `Data.TaggedError` y se mapean a HTTP: 400 validación, 404 no encontrado,
  422 entrada no reconocible, 503 modelo no disponible, 500 interno. El mensaje va en español.
- **Runtime:** hay un solo `ManagedRuntime` para toda la app. Los tests usan *layers* de prueba, con
  STT/TTS simulados y almacenamiento en memoria.
- **Carga de modelos:** `makeLazyModel` carga cada modelo una sola vez aunque lleguen peticiones
  concurrentes, permite reintentar tras un error, ejecuta las inferencias en serie y precalienta en
  segundo plano.
- **Versión de Effect:** se fijó **effect 3.22**. La versión 4.0 salió el 2026-10-01 con cambios
  incompatibles y su ecosistema todavía no la soporta.

### Frontend: React 19 + Vite

- **React Query:** `useQuery` para health (con *polling* adaptativo), léxico, alfabeto y muestras.
  `useMutation` para el resto. Hay una fábrica de *query keys* y un cliente tipado con los
  contratos de `shared`.
- **Componentes:** 15 componentes de UI reutilizables propios (`components/ui`). **Solo**
  `lucide-react` para íconos.
- **Rendimiento:** MediaPipe corre en un bucle `requestAnimationFrame` que alimenta un *store* externo
  (sin re-renders a 30 fps). El overlay dibuja directo en canvas y three.js va en un chunk *lazy*.
- **Respaldo sin conexión:** si el backend cae, traducción y letras siguen funcionando con `shared`.

---

## 3. Análisis de modelos preentrenados (Hugging Face)

La búsqueda se hizo el 2026-10-04 con la API de Hugging Face (*datasets*, *Spaces* y fichas de
modelo) y búsqueda web.

| Modelo / recurso | Lengua | Entrada | Clases | Ejecutable en JS | Veredicto |
|---|---|---|---|---|---|
| `carlosrivapalacio/LSM-models` (IPN) | LSM | landmarks MediaPipe, 96 frames × 225 | 680 palabras | No (PyTorch `.pt`, 82–191 MB) | **Descartado.** Sin licencia. Hay 732 videos para 680 clases (≈1 por seña), así que el «99.86 %» es prácticamente precisión sobre datos de entrenamiento; su propio *few-shot* da 14.9 % |
| `matiascodeds/lsa-fingerspelling` (Space) | LSA (Argentina) | 21 landmarks | 21 letras | No (sklearn `.joblib`) | Útil como referencia del enfoque; datos sin licencia |
| `OscarRodri/Traductor-Senas-IA` | LSP (Perú) | 42 valores x,y → SVM | alfabeto | No (`.pkl`) | Referencia del enfoque |
| `kakao-or/traductor-lsm` | LSM | ? | ? | No (Keras `.h5`) | Sin documentación |
| `vania2911/esp-to-lsm-*` (MarianMT/BART) | ES → glosas LSM | texto | — | No sin conversión | Es de LSM; sirve como referencia de arquitectura para un traductor ES → glosas LSP |
| `prithivMLmods/Alphabet-Sign-Language-Detection` | **ASL** | imagen | A–Z | No | No es una lengua latinoamericana |

Datasets: LSA-T y `pedroodb/glosl-lsat` (Argentina) están en HF. LSA64, LSC50/70 (Colombia) y el
dataset grande de alfabeto LSM están **fuera** de HF. Los de Perú y Chile en HF son casi vacíos.

**Conclusión para Perú:** no existe hoy en Hugging Face un modelo de **LSP** utilizable. Los dos
recursos peruanos (`OscarRodri/Traductor-Senas-IA`, un SVM sin pesos exportables, y los datasets
`Fulo1/senas-lsp-dataset` y `sebasiyk/letras_lenguaje_de_senas_peruano`) son demostraciones con muy
pocos ejemplos. Los modelos más grandes de la región son de México o Argentina, que son **otras
lenguas**, y además tienen problemas de licencia o de precisión.

Por eso se eligió el enfoque que comparten todos los proyectos serios del área, incluido el peruano:
**landmarks de MediaPipe más un clasificador ligero propio**, con plantillas paramétricas iniciales y
**calibración por persona**. La propia herramienta de calibración sirve además para construir un
dataset LSP. La sección 4 lo detalla.

### Modelos usados

| Tarea | Modelo | Runtime | Tamaño | Licencia | Tiempos medidos (CPU) |
|---|---|---|---|---|---|
| Landmarks de mano | MediaPipe HandLandmarker float16 | `@mediapipe/tasks-vision` 1.0.1 (WASM, GPU→CPU) | 7.8 MB | Apache-2.0 | ~30 fps en tiempo real |
| Anclas corporales | MediaPipe PoseLandmarker lite | ídem, cada 3 frames | 5.8 MB | Apache-2.0 | — |
| Voz → texto | `onnx-community/whisper-base` (q8) | `@huggingface/transformers` 4.3 + onnxruntime-node en Bun | 77 MB | MIT | carga 13 s la 1.ª vez / 0.5 s desde caché; 1.1–1.6 s por cada 2–4 s de audio |
| Texto → voz | `Xenova/mms-tts-spa` (VITS, fp32, 16 kHz) | ídem | 114 MB | **CC-BY-NC-4.0** | carga 17 s / 0.5–1 s; 0.3–1.3 s por frase |
| Reconocimiento de señas | Plantillas LSP paramétricas + k-NN + DTW | TypeScript puro (`shared`) | — | propio | < 1 ms por frame |
| Avatar | `VRM1_Constraint_Twist_Sample` (pixiv), VRM 1.0 | three 0.186 + @pixiv/three-vrm 3.5 | 10.3 MB | VRM Public License 1.0 (redistribución y uso comercial permitidos) | ~60 fps con GPU; ~20 fps con WebGL por software |

Alternativas probadas o evaluadas:
- `whisper-small` q8 es más preciso pero 2× más lento.
- El TTS en q8 (38 MB) sintetiza más lento que fp32 en esta CPU.
- Para **uso comercial** hay que sustituir MMS-TTS. Las opciones son `onnx-community/Supertonic-TTS-2-ONNX`
  (OpenRAIL, soporta español, ~262 MB) o una voz Piper en español (p. ej. `es_MX-claude-high`, Apache-2.0; Piper no tiene voz
  peruana publicada), esta última vía onnxruntime + espeak-ng.

---

## 4. Detalle técnico del reconocimiento de señas

### 4.1 Vectorización (lo que se ve sobre el video)

1. **Landmarks:** MediaPipe entrega 21 puntos (x, y, z) por mano.
2. **Vector normalizado de 63 valores** (`normalizeLandmarks`): se traslada a la muñeca, se escala por
   el tamaño de la palma (muñeca → MCP medio) y se rota al marco de la mano (base ortonormal
   *arriba / índice-meñique / normal de la palma*). Es la «huella» de la mano y se muestra en barras.
3. **Vector invariante de 29 características** (`extractFeatures`). Es lo que usa el clasificador:
   - flexión MCP y PIP+DIP de cada dedo (10)
   - distancias de la punta del pulgar a las otras puntas, a los MCP y al PIP del índice (8)
   - distancias entre puntas vecinas (3)
   - ángulos de apertura entre dedos (3)
   - orientación: dirección de la palma y del índice, y |normal.z| (5)

   Todas son **invariantes a escala, posición y espejo**, así que mano izquierda y derecha dan el
   mismo vector (hay un test que lo verifica).

### 4.2 Clasificador de letras (k-NN ponderado)

- **Plantillas:** se sintetizan desde el modelo paramétrico de la mano (`handshapes.ts`). Cada una de
  las 20 letras estáticas y las 6 formas de palabra se genera con 8 orientaciones × 2 espejos.
- **Vecinos:** k = 7, voto `exp(−d/τ)` con τ = 0.12 y distancia euclídea ponderada por grupo
  (orientación ×1.6, apertura ×3, flexión ×1.4).
- **Rechazo:** si el vecino más cercano está a d > 1.1, el resultado es «desconocido».
- **Calibración:** las muestras de la persona usuaria pesan ×8, de modo que una sola muestra personal
  domina sobre las plantillas genéricas.

### 4.3 Calibración del modelo con manos reales

La primera versión de las plantillas tenía **0/3 aciertos con manos reales**, aunque acertaba 126/126
con datos sintéticos. Para comprobarlo se extrajeron landmarks reales con MediaPipe de 3 fotos de
referencia (V, índice arriba, pulgar arriba).

**Hallazgo:** en MediaPipe la flexión MCP aparente de un dedo cerrado es mucho menor que la anatómica
(≈ 0.19 frente a 0.47), porque la profundidad z se comprime. Además, el pulgar real queda más cerca de
la palma.

**Corrección:** se ajustaron las poses base con una búsqueda por coordenadas que minimiza la distancia
a los vectores reales:
- dedo cerrado: MCP 60°, PIP 115°, DIP 50°
- pulgar cruzado: `{abduct 0, oppose 0.15, flex 0.7}`
- pulgar arriba: con la mano de lado

**Resultado:** 3/3 fotos reales correctas, la pose aleatoria se rechaza y los sintéticos siguen en
126/126. Estos landmarks reales quedaron como **test de regresión**
(`packages/shared/test/real-hands.test.ts`).

### 4.4 Reconocimiento de señas de palabra (secuencias)

Una seña se describe con sus parámetros formacionales: **configuración manual, ubicación y
movimiento**.
- **Configuración:** la distribución de formas observadas en los frames, comparada por afinidad
  entre formas (así, POINT y Z cuentan como equivalentes).
- **Ubicación:** posición de la mano relativa a la nariz y los hombros (PoseLandmarker), en 9 zonas
  desde la frente hasta la cintura.
- **Movimiento:** se clasifica la trayectoria (reversiones, longitud del camino, desplazamiento neto,
  cambio de escala) en 11 tipos: quieto, ola, sacudida, toque, círculo, adelante, hacia sí, abajo,
  arriba, lateral y arco.

Cada candidato del léxico se puntúa como 0.45·forma + 0.35·movimiento + 0.15·ubicación + 0.05·nº de
manos. Además, las secuencias grabadas por la persona usuaria se comparan con **DTW**.

### 4.5 Texto → señas (gramática LSP simplificada)

- **Normalización:** sin tildes pero conservando la ñ para el deletreo.
- **Frases:** búsqueda voraz de frases de hasta 3 palabras (por favor, buenos días, te quiero…).
- **Omisiones:** se eliminan artículos, preposiciones y cópulas (ser/estar), como en la LSP.
- **Palabras ambiguas:** «él» es pronombre y «el» es artículo; «sé» es el verbo saber; «cómo» al
  inicio de pregunta es interrogativo y en otro caso es el verbo comer.
- **Números:** se escriben en palabras y se deletrean.
- **Deletreo:** lo que no está en el léxico se deletrea respetando LL, RR y Ñ.
- **Contenido:** el léxico tiene 41 glosas y el alfabeto 29 unidades, 9 de ellas dinámicas (J, K, LL,
  Ñ, Q, RR, X, Z…).

### 4.6 Avatar 3D

- **Modelo:** VRM 1.0 con los **30 huesos de dedos** y expresiones faciales, renderizado con three.js
  y `@pixiv/three-vrm`.
- **Retargeting** (`features/avatar/three/retarget.ts`): las configuraciones manuales de `shared` se
  traducen a rotaciones de falanges (flexión en Z y abducción en Y; el pulgar se orienta hacia los
  puntos del modelo de la mano).
- **Brazos:** IK analítica de 2 huesos con vector polar para el codo. La torsión pasa al antebrazo
  (máx. 110°) y las ubicaciones se miden en «cabezas» desde los huesos del propio modelo.
- **Rasgos no manuales:** articulación labial (aa/oh) al señar, vocales durante el deletreo, alegría
  en saludos y GRACIAS, tristeza en TRISTE, cejas y cabeza inclinadas en preguntas, parpadeo y
  respiración.
- **Reloj compartido:** el mismo *timeline* puro mueve el avatar 3D y el 2D, así que subtítulos,
  progreso y controles son idénticos.
- **Respaldo:** si no hay WebGL o el modelo falla al cargar, se cambia al avatar 2D SVG y se muestra
  un aviso.

---

## 5. Resultados

### Pruebas automatizadas (ejecutadas el 2026-10-04)

| Suite | Herramienta | Resultado |
|---|---|---|
| `packages/shared` | `bun test` | **18 pass**, 0 fail (incluye 4 con landmarks reales) |
| `apps/api` | `bun test` | **115 pass**, 4 skip (integración con modelos, se activa con `RUN_MODEL_TESTS=1`), 0 fail |
| `apps/api` modelos reales | `bun run test:models` | **3 pass** (TTS → STT de ida y vuelta) |
| `apps/web` | Vitest + Testing Library | **127 pass** en 17 archivos |
| e2e simulado | Playwright | **36 pass** (navegación, diccionario, avatar 3D/2D, interruptores, responsive, poses) |
| e2e real | Playwright con `REAL_E2E=1` | **3 pass** (mano real, calibración, voz real) |
| Lint | Biome 2.5 | `Checked 196 files … No fixes applied`: **0 errores, 0 avisos** |
| Tipos | `tsc --noEmit` × 3 | sin errores |
| React Doctor | `react-doctor` | **88/100** (antes 64). Quedan 2 avisos de «mutación sin invalidación» en traducciones que no modifican datos del servidor |
| Build | Vite | `index` 429 kB (137 kB gzip) · `Avatar3D` *lazy* 763 kB (191 kB gzip) |

### Resultados con datos reales

| Prueba | Resultado |
|---|---|
| Foto real «V» → k-NN (Python MediaPipe) | **V** (confianza 1.0) |
| Foto real «índice arriba» → formas | **POINT/Z** |
| Foto real «pulgar arriba» → formas | **THUMB_UP** |
| Pose aleatoria (`woman_hands.jpg`) | rechazada como desconocida ✔ |
| Cámara falsa con la «V» real, **sin calibrar** (navegador) | **U** (confusión real: en ese frame la V está poco abierta, con distancia entre puntas de 0.37 frente a 0.34 de U) |
| Misma cámara **tras 1 muestra de calibración** | **V** reconocida por el backend ✔ |
| «Hola, me llamo Ana. Gracias.» → TTS → Whisper | transcripción con ≥ 2 de 4 palabras clave; traducción HOLA · YO · NOMBRE · A-N-A · GRACIAS ✔ |
| WebM/Opus «Buenos días, ¿dónde está el baño?» → Whisper | «Buenos días, donde está el baño.» |

**Conclusión honesta:** el sistema funciona de punta a punta con modelos reales. Sin embargo, el
reconocimiento con **solo plantillas genéricas** confunde letras vecinas (U/V). La calibración por
persona, que ya está implementada y probada, lo corrige. Para producción hace falta un dataset LSP
real con varios señantes (sección 8).

---

## 6. Capturas de la interfaz

Las genera Playwright en `docs/capturas/`.

### Vectorización sobre una mano real (MediaPipe en el navegador)
![Vectorización mano real](capturas/vectorizacion-mano-real.png)

### Vectorización desactivada
![Vectorización desactivada](capturas/vectorizacion-desactivada.png)

### Reconocimiento tras calibrar y página de calibración
![Reconocimiento](capturas/reconocimiento-mano-real.png)
![Calibración con mano real](capturas/calibracion-mano-real.png)

### Avatar 3D: voz real → señas
![Avatar voz real](capturas/avatar-voz-real.png)

### Avatar 3D: poses
| Reposo | A | B | L | V |
|---|---|---|---|---|
| ![](capturas/avatar3d-reposo.png) | ![](capturas/avatar3d-letra-a.png) | ![](capturas/avatar3d-letra-b.png) | ![](capturas/avatar3d-letra-l.png) | ![](capturas/avatar3d-letra-v.png) |

| Y | HOLA (frente) | GRACIAS (barbilla) | YO (pecho) |
|---|---|---|---|
| ![](capturas/avatar3d-letra-y.png) | ![](capturas/avatar3d-hola.png) | ![](capturas/avatar3d-gracias.png) | ![](capturas/avatar3d-yo.png) |

### Responsive: conversación
| Escritorio 1440 | Tablet 834 | Móvil 390 |
|---|---|---|
| ![](capturas/conversacion-desktop.png) | ![](capturas/conversacion-tablet.png) | ![](capturas/conversacion-mobile.png) |

### Otras páginas
![Diccionario](capturas/diccionario-desktop.png)
![Calibración](capturas/calibracion-desktop.png)
![Acerca](capturas/acerca-desktop.png)
![Avatar 2D](capturas/avatar-senando.png)

---

## 7. Requisitos para correrlo

Ver [README.md](../README.md). En resumen: Bun 1.4, Node 24 (Playwright), ffmpeg, Chromium/Chrome e
internet en el primer arranque (unos 190 MB de modelos de voz y 14 MB de MediaPipe).

```bash
bun install
bun run dev                # http://localhost:5173 (API en :3001)
bun run check              # lint + tipos + tests
bun run e2e && bun run e2e:real
```

---

## 8. Limitaciones y próximos pasos

1. **Validación lingüística.** Las 41 glosas y las configuraciones del alfabeto son aproximaciones
   paramétricas y **deben validarse con personas sordas peruanas o intérpretes de LSP**. Las
   ubicaciones, movimientos y algunas configuraciones pueden diferir de la LSP real. Algunos pares están
   cerca entre sí (F/T, U/V/R).
2. **Datos reales de LSP.** El paso más valioso es construir un dataset de LSP con varios señantes
   peruanos. Se puede hacer con la página de Calibración, que ya guarda secuencias de landmarks
   etiquetadas, en colaboración con la comunidad sorda y con intérpretes de LSP. Con unos cientos de
   muestras por seña se puede entrenar un MLP o GRU pequeño, exportarlo a ONNX y conectarlo como
   `SignClassifier` sin cambiar el resto del pipeline.
3. **Señas de palabra.** El reconocedor por parámetros formacionales es heurístico. Con datos se
   puede pasar a un modelo de secuencias (GRU/Transformer sobre landmarks, exportado a ONNX).
4. **Otras variantes** (LSM, LSC, LSA, LSCh): requieren su propio léxico y alfabeto. La arquitectura
   ya separa variante, plantillas y calibración.
5. **Licencia del TTS:** MMS-TTS es solo para uso no comercial. Ver las alternativas en la sección 3.
6. **Avatar:** las ubicaciones se afinaron a ojo sobre este modelo y no hay detección de colisiones,
   así que algunas señas a dos manos pueden atravesar ligeramente el cuerpo. La expresión facial es
   simplificada.
7. **Sin conexión:** MediaPipe se carga desde CDN. Para usar la app sin internet hay que servir esos
   archivos localmente.
