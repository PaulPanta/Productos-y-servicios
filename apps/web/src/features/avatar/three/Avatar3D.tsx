import { type VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm"
import { useEffect, useRef, useState } from "react"
import {
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  type Object3D,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { Spinner } from "../../../components/ui"
import { type AvatarClock, frozenPoseFromSearch } from "./clock"
import { sampleTimeline3D } from "./pose3d"
import { AvatarRig3D } from "./rig3d"

export const AVATAR_MODEL_URL = `${import.meta.env.BASE_URL}models/avatar.vrm`

export interface Avatar3DProps {
  readonly clock: AvatarClock
  /** Se llama si WebGL falla o el modelo no carga (el reproductor vuelve al 2D). */
  readonly onError: (message: string) => void
  readonly title: string
}

type LoadState = { readonly kind: "loading"; readonly progress: number } | { readonly kind: "ready" } | { readonly kind: "error" }

const disposeObject = (root: Object3D) => {
  VRMUtils.deepDispose(root)
}

/** Detecta WebGL por software, mucho más lento que una GPU. */
const isSoftwareRenderer = (renderer: WebGLRenderer): boolean => {
  try {
    const gl = renderer.getContext()
    const info = gl.getExtension("WEBGL_debug_renderer_info")
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    return /swiftshader|llvmpipe|software/i.test(name)
  } catch {
    return false
  }
}

/** Encuadra de la cabeza a la cintura según la proporción del lienzo. */
const frameCamera = (camera: PerspectiveCamera, rig: AvatarRig3D, aspect: number) => {
  const a = rig.anchors()
  const hu = a.eyes.y - a.neck.y
  const top = a.eyes.y + hu * 1.35
  const bottom = a.hips.y - hu * 0.2
  const height = top - bottom
  const shoulderSpan = Math.abs(a.leftShoulder.x - a.rightShoulder.x)
  const width = shoulderSpan * 2.6
  const fov = (camera.fov * Math.PI) / 180
  const distV = height / 2 / Math.tan(fov / 2)
  const distH = width / 2 / (Math.tan(fov / 2) * aspect)
  const dist = Math.max(distV, distH)
  const cy = (top + bottom) / 2
  camera.position.set(0, cy + hu * 0.15, a.chest.z + dist)
  camera.lookAt(new Vector3(0, cy, a.chest.z))
  camera.aspect = aspect
  camera.updateProjectionMatrix()
}

/** Avatar 3D (three.js + VRM). Se carga de forma diferida para no inflar el paquete inicial. */
export default function Avatar3D({ clock, onError, title }: Avatar3DProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<LoadState>({ kind: "loading", progress: 0 })
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let disposed = false
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power", preserveDrawingBuffer: false })
    } catch {
      setState({ kind: "error" })
      onErrorRef.current("Tu navegador no pudo iniciar WebGL; se muestra el avatar 2D.")
      return
    }
    // Con WebGL por software (SwiftShader/llvmpipe) se baja la resolución y los FPS para no
    // acaparar el hilo principal (la reproducción y los controles deben seguir fluidos).
    const software = isSoftwareRenderer(renderer)
    const minFrameMs = software ? 1000 / 20 : 0
    renderer.setPixelRatio(software ? 1 : Math.min(2, window.devicePixelRatio || 1))
    renderer.outputColorSpace = SRGBColorSpace
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.className = "avatar3d__canvas"
    renderer.domElement.setAttribute("aria-hidden", "true")
    host.appendChild(renderer.domElement)

    const scene = new Scene()
    const camera = new PerspectiveCamera(22, 1, 0.05, 20)
    scene.add(new HemisphereLight(0xffffff, 0x8a7f9c, 1.4))
    scene.add(new AmbientLight(0xffffff, 0.35))
    const key = new DirectionalLight(0xffffff, 1.6)
    key.position.set(0.8, 1.6, 2.2)
    scene.add(key)
    const rim = new DirectionalLight(0xc7d2fe, 0.6)
    rim.position.set(-1.5, 1.2, -1)
    scene.add(rim)

    let vrm: VRM | null = null
    let rig: AvatarRig3D | null = null
    const frozen = import.meta.env.DEV ? frozenPoseFromSearch(window.location.search) : null

    const resize = () => {
      const w = Math.max(1, host.clientWidth)
      const h = Math.max(1, host.clientHeight)
      renderer.setSize(w, h, false)
      if (rig) frameCamera(camera, rig, w / h)
      else {
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
    }

    let raf = 0
    let last = -1
    let elapsed = 0
    let inView = true
    const render = (now: number) => {
      raf = 0
      // Hasta que el modelo carga no hay nada que dibujar (el aviso de carga es HTML).
      if (vrm && rig && (last < 0 || now - last >= minFrameMs)) {
        const dt = last < 0 ? 0 : Math.min(0.1, (now - last) / 1000)
        last = now
        elapsed += dt
        const source = frozen ?? clock
        rig.apply(sampleTimeline3D(source.timeline, source.timeMs), elapsed)
        vrm.update(dt)
        renderer.render(scene, camera)
      }
      schedule()
    }
    const schedule = () => {
      if (disposed || raf || !vrm || !inView || document.hidden) return
      raf = requestAnimationFrame(render)
    }
    const resume = () => {
      // Al reanudar, no acumular el tiempo en pausa.
      last = -1
      schedule()
    }

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null
    ro?.observe(host)
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((entries) => {
            inView = entries.some((e) => e.isIntersecting)
            resume()
          })
        : null
    io?.observe(host)
    const onVisibility = resume
    document.addEventListener("visibilitychange", onVisibility)
    resize()

    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))
    loader
      .loadAsync(AVATAR_MODEL_URL, (e) => {
        if (!disposed && e.total > 0) setState({ kind: "loading", progress: Math.min(99, Math.round((e.loaded / e.total) * 100)) })
      })
      .then((gltf) => {
        const loaded = gltf.userData.vrm as VRM | undefined
        if (!loaded) throw new Error("El archivo no contiene un VRM")
        if (disposed) {
          disposeObject(gltf.scene)
          return
        }
        VRMUtils.removeUnnecessaryVertices(gltf.scene)
        VRMUtils.combineSkeletons(gltf.scene)
        VRMUtils.rotateVRM0(loaded)
        loaded.scene.traverse((o) => {
          o.frustumCulled = false
        })
        scene.add(loaded.scene)
        vrm = loaded
        rig = new AvatarRig3D(loaded)
        if (loaded.lookAt) loaded.lookAt.target = camera
        resize()
        setState({ kind: "ready" })
        schedule()
        if (import.meta.env.DEV) (window as unknown as { __avatar3d?: unknown }).__avatar3d = { vrm, rig, camera }
      })
      .catch(() => {
        if (disposed) return
        setState({ kind: "error" })
        onErrorRef.current("No se pudo cargar el modelo 3D; se muestra el avatar 2D.")
      })
    schedule()

    return () => {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      ro?.disconnect()
      io?.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      if (vrm) disposeObject(vrm.scene)
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [clock])

  return (
    <div
      ref={hostRef}
      className="avatar3d"
      role="img"
      aria-label={title}
      data-testid="avatar3d"
      data-state={state.kind}
      aria-busy={state.kind === "loading" || undefined}
    >
      {state.kind === "loading" && (
        <div className="avatar3d__loading">
          <Spinner size={22} label="Cargando avatar 3D" />
          <span className="avatar3d__progress">Cargando avatar 3D… {state.progress}%</span>
        </div>
      )}
    </div>
  )
}
