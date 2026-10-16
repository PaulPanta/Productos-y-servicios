import { ALL_SHAPES, synthesizeHandFrame } from "@senas/shared"
import { describe, expect, it } from "vitest"
import { solveElbow3D } from "./ik"
import { type AvatarMotion, motionOffset } from "./motion"
import { boundsOf, handDrawOrder, projectHand } from "./projection"
import { rigAvatar } from "./rig"
import { buildTimeline, sampleTimeline } from "./timeline"

const flat = synthesizeHandFrame(ALL_SHAPES.FLAT!)

describe("projectHand", () => {
  it("centra la mano (muñeca–MCP medio) en el punto pedido", () => {
    const pts = projectHand(flat, { center: { x: 100, y: 50 }, size: 40 })
    const cx = (pts[0]!.x + pts[9]!.x) / 2
    const cy = (pts[0]!.y + pts[9]!.y) / 2
    expect(cx).toBeCloseTo(100)
    expect(cy).toBeCloseTo(50)
  })

  it("los dedos apuntan hacia arriba en pantalla (y negativo)", () => {
    const pts = projectHand(flat, { center: { x: 0, y: 0 }, size: 40 })
    expect(pts[12]!.y).toBeLessThan(pts[0]!.y)
  })

  it("escala con el tamaño y refleja con mirror", () => {
    const a = projectHand(flat, { center: { x: 0, y: 0 }, size: 10 })
    const b = projectHand(flat, { center: { x: 0, y: 0 }, size: 20 })
    expect(boundsOf(b).height).toBeCloseTo(boundsOf(a).height * 2)
    const m = projectHand(flat, { center: { x: 0, y: 0 }, size: 10, mirror: true })
    // El índice queda al lado opuesto del meñique al reflejar.
    expect(Math.sign(a[5]!.x - a[17]!.x)).toBe(-Math.sign(m[5]!.x - m[17]!.x))
  })

  it("el yaw de cámara altera x pero conserva la longitud vertical", () => {
    const a = projectHand(flat, { center: { x: 0, y: 0 }, size: 10 })
    const b = projectHand(flat, { center: { x: 0, y: 0 }, size: 10, view: { yaw: 30 } })
    expect(b[5]!.x).not.toBeCloseTo(a[5]!.x)
    expect(b[12]!.y - b[0]!.y).toBeCloseTo(a[12]!.y - a[0]!.y)
  })

  it("handDrawOrder ordena de atrás hacia adelante", () => {
    const fist = projectHand(synthesizeHandFrame(ALL_SHAPES.S!), { center: { x: 0, y: 0 }, size: 10 })
    const parts = handDrawOrder(fist)
    expect(parts).toHaveLength(6)
    for (let i = 1; i < parts.length; i++) expect(parts[i]!.depth).toBeGreaterThanOrEqual(parts[i - 1]!.depth)
  })
})

describe("solveElbow3D", () => {
  const s = { x: 0, y: 0, z: 0 }
  const pole = { x: -0.5, y: 1, z: -0.3 }

  it("respeta las longitudes de los huesos cuando la muñeca es alcanzable", () => {
    const w = { x: 60, y: 40, z: 50 }
    const e = solveElbow3D(s, w, 100, 90, pole)
    expect(Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z)).toBeCloseTo(100, 3)
    expect(Math.hypot(e.x - w.x, e.y - w.y, e.z - w.z)).toBeCloseTo(90, 3)
  })

  it("el codo se inclina hacia el polo (abajo)", () => {
    const e = solveElbow3D(s, { x: 0, y: -80, z: 60 }, 100, 90, pole)
    expect(e.y).toBeGreaterThan(-80)
  })

  it("fuera de alcance estira el brazo en línea recta", () => {
    const e = solveElbow3D(s, { x: 0, y: 500, z: 0 }, 100, 90, pole)
    expect(e.x).toBeCloseTo(0, 0)
    expect(e.y).toBeCloseTo(100, 1)
  })
})

describe("motionOffset", () => {
  const cyclic: AvatarMotion[] = ["none", "wave", "tap", "circle", "shake", "twist"]
  it.each(cyclic)("%s empieza y termina en reposo", (m) => {
    for (const p of [0, 1]) {
      const o = motionOffset(m, p)
      expect(Math.abs(o.dx) + Math.abs(o.dy) + Math.abs(o.ds)).toBeLessThan(1e-6)
    }
  })

  it("down baja y up sube", () => {
    expect(motionOffset("down", 1).dy).toBeGreaterThan(motionOffset("down", 0).dy)
    expect(motionOffset("up", 1).dy).toBeLessThan(motionOffset("up", 0).dy)
  })

  it("forward acerca la mano (escala mayor)", () => {
    expect(motionOffset("forward", 1).ds).toBeGreaterThan(0)
  })
})

describe("rigAvatar", () => {
  it("las manos quedan unidas a los antebrazos", () => {
    const tl = buildTimeline([{ type: "sign", word: "gracias", gloss: "GRACIAS" }])
    const seg = tl.segments[1]!
    const rig = rigAvatar(sampleTimeline(tl, seg.start + 100))
    expect(rig.dominant.wrist).toBe(rig.dominant.hand[0])
    expect(rig.dominant.hand).toHaveLength(21)
    expect(rig.dominant.shoulder.x).toBeLessThan(rig.weak.shoulder.x)
  })
})
