// Lenguaje de Señas en Railway. Aplicar con `railway config plan` / `railway config apply`.
// Quitar un recurso o variable de este archivo lo borra en Railway.

import { defineRailway, github, project, service, volume } from "railway/iac"

const REGION = "us-east4-eqdc4a"
const API_PORT = "3001"
const WEB_PORT = "3000"

export default defineRailway(() => {
  const repo = github("PaulPanta/Productos-y-servicios", { branch: "main", checkSuites: false })

  // Muestras de calibración (samples.json) y caché de los modelos de Hugging Face.
  const apiData = volume("api-data", { region: REGION, sizeMB: 1000, allowOnlineResize: true })

  const watchShared = ["/packages/**", "/package.json", "/bun.lock"]

  // Sin dominio público: la web le reenvía `/api/*` por la red privada.
  const api = service("api", {
    source: repo,
    build: {
      builder: "RAILPACK",
      buildEnvironment: "V3",
      watchPatterns: ["/apps/api/**", ...watchShared],
    },
    start: "bun run --filter @senas/api start",
    healthcheck: "/api/health",
    healthcheckTimeout: 120,
    replicas: { [REGION]: 1 },
    networking: { privateNetworkEndpoint: "api" },
    volumeMounts: { "/data": apiData },
    deploy: {
      limitOverride: { containers: { cpu: 1, memoryBytes: 2_000_000_000 } },
      sleepApplication: true,
      overlapSeconds: 0,
      drainingSeconds: 30,
    },
    env: {
      NODE_ENV: "production",
      PORT: API_PORT,
      DATA_DIR: "/data/samples",
      MODELS_CACHE: "/data/models",
      // La API decodifica el audio con ffmpeg; Railpack lo instala en la imagen final.
      RAILPACK_DEPLOY_APT_PACKAGES: "ffmpeg",
    },
  })

  const web = service("web", {
    source: repo,
    build: {
      builder: "RAILPACK",
      buildEnvironment: "V3",
      buildCommand: "bun run --filter @senas/web build",
      watchPatterns: ["/apps/web/**", ...watchShared],
    },
    start: "bun run --filter @senas/web start",
    healthcheck: "/healthz",
    healthcheckTimeout: 120,
    replicas: { [REGION]: 1 },
    networking: {
      serviceDomains: { "lenguaje-senas.up.railway.app": { port: Number(WEB_PORT) } },
    },
    deploy: {
      limitOverride: { containers: { cpu: 0.5, memoryBytes: 500_000_000 } },
      sleepApplication: true,
      overlapSeconds: 0,
      drainingSeconds: 30,
    },
    env: {
      NODE_ENV: "production",
      PORT: WEB_PORT,
      // biome-ignore lint/suspicious/noTemplateCurlyInString: sintaxis de referencias de Railway
      API_INTERNAL_URL: "http://${{api.RAILWAY_PRIVATE_DOMAIN}}:3001",
    },
  })

  return project("Lenguaje de Señas", { resources: [api, web, apiData] })
})
