# Despliegue en Railway

El proyecto se despliega en Railway como **2 servicios + 1 volumen**. No usa base de datos.

| Recurso | Qué es | Público |
|---|---|---|
| `web` | React + Vite. Sirve los archivos de `apps/web/dist` con [apps/web/server.ts](apps/web/server.ts) y reenvía `/api/*` a la API | Sí, tiene un dominio `*.up.railway.app` |
| `api` | Bun + Elysia ([apps/api](apps/api)). Incluye Whisper (voz a texto) y MMS-TTS (texto a voz) | No, solo red privada |
| `api-data` | Volumen montado en `/data` del servicio `api`. Guarda `samples.json` y la caché de modelos | — |

```
Navegador ──► web (dominio público) ──/api/*──► api (red privada) ──► /data (volumen)
```

La web y la API comparten origen, así que no hace falta configurar CORS ni `VITE_API_URL`.

El despliegue se hace con la CLI de Railway y toda la configuración está en [.railway/railway.ts](.railway/railway.ts).

## Requisitos

- [CLI de Railway](https://docs.railway.com/guides/cli) instalada.
- El repositorio conectado a tu cuenta de GitHub en Railway.

Antes del primer despliegue, revisa en [.railway/railway.ts](.railway/railway.ts):
- `github("PaulPanta/Productos-y-servicios", ...)`: el repositorio y la rama que Railway va a desplegar.
- `"lenguaje-senas.up.railway.app"`: el dominio de la web. Si ya está ocupado, cámbialo por otro.
- `REGION`: la región de los servicios y del volumen.

## Desplegar

Desde la raíz del repositorio:

```bash
railway login
railway init            # crea el proyecto (o `railway link` si ya existe)
railway config plan     # muestra lo que se va a crear
railway config apply    # crea los servicios, el volumen y las variables
```

Después, Railway despliega automáticamente cada push a `main`. Gracias a los `watchPatterns`, cada servicio solo se vuelve a desplegar cuando cambia su carpeta (`apps/api/**` o `apps/web/**`) o algo compartido (`packages/**`, `package.json`, `bun.lock`).

## Cambiar la configuración

Toda la configuración vive en `railway.ts`, así que los cambios se hacen ahí y no en el panel de Railway:

1. Edita [.railway/railway.ts](.railway/railway.ts).
2. Revisa los cambios con `railway config plan`.
3. Aplícalos con `railway config apply`.

> Quitar un recurso o una variable de `railway.ts` también lo borra en Railway.

---

## Variables de entorno

Están definidas en el bloque `env` de cada servicio en `railway.ts`.

| Variable | Servicio | Para qué sirve |
|---|---|---|
| `PORT` | ambos | Puerto en el que escucha el servicio |
| `DATA_DIR` | api | Carpeta de `samples.json` (muestras de calibración). Tiene que estar dentro del volumen |
| `MODELS_CACHE` | api | Carpeta donde se descargan los modelos de Hugging Face. Tiene que estar dentro del volumen |
| `RAILPACK_DEPLOY_APT_PACKAGES` | api | Instala `ffmpeg`, que la API usa para decodificar el audio |
| `API_INTERNAL_URL` | web | Dirección privada de la API a la que se reenvía `/api/*` |

Variables opcionales de la API (tienen valores por defecto en [config.ts](apps/api/src/shared/config.ts)): `STT_MODEL`, `STT_DTYPE`, `TTS_MODEL`, `TTS_DTYPE`, `FFMPEG_PATH`, `CORS_ORIGIN`.

---

## Qué esperar en el primer despliegue

- **Los modelos se descargan solos.** La primera petición de voz baja Whisper y MMS-TTS desde Hugging Face al volumen (`/data/models`), así que tarda más que las siguientes. A partir de ahí se cargan desde el volumen.
- **Si los servicios están en reposo (sleep),** la primera visita los despierta y tarda unos segundos en responder.

## Comprobar que funciona

1. Abre `https://<dominio-web>/healthz`: debe responder `ok`.
2. Abre `https://<dominio-web>/api/health`: debe devolver `{"status":"ok", ...}` con la lista de modelos.
3. Abre la web, entra a **Conversación** y prueba el micrófono. El primer intento tarda mientras se cargan los modelos.

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| `/api/*` responde 502 | La API no está levantada o está fallando (revisa sus logs con `railway logs --service api`), o `API_INTERNAL_URL` está mal escrita |
| Error al transcribir audio | Falta `RAILPACK_DEPLOY_APT_PACKAGES=ffmpeg` en la API |
| Las muestras de calibración se borran tras cada despliegue | El volumen no está montado en `/data`, o `DATA_DIR` apunta fuera de él |
| La API se reinicia al procesar voz | Poca memoria para los modelos: sube `memoryBytes` del servicio `api` en `railway.ts` |
