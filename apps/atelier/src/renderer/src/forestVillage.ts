import * as THREE from 'three'
import type { BuildStage } from '../../shared/forest'

/**
 * The village of the forest (Theo, 2026-10-14): a building per ticket, raised with the wood it cut —
 * a red-roofed house for a feature, a slate-roofed workshop for a bug — and the villagers that are the
 * sessions at work. Low poly, flat-shaded, a handful of shared materials.
 */

export type VillageMaterials = ReturnType<typeof villageMaterials>

export function villageMaterials(): {
  stone: THREE.MeshStandardMaterial
  wall: THREE.MeshStandardMaterial
  roofRed: THREE.MeshStandardMaterial
  roofSlate: THREE.MeshStandardMaterial
  timber: THREE.MeshStandardMaterial
  door: THREE.MeshStandardMaterial
  window: THREE.MeshStandardMaterial
  skin: THREE.MeshStandardMaterial
  tunics: THREE.MeshStandardMaterial[]
} {
  const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra })
  return {
    stone: flat('#9a968c'),
    wall: flat('#e2d3ae'),
    roofRed: flat('#b5533c'),
    roofSlate: flat('#56667a'),
    timber: flat('#8a5f38'),
    door: flat('#5b3a22'),
    // The windows light up at night where a session works (emissive, set by the scene).
    window: flat('#3b4a5a', { emissive: '#ffcf7a', emissiveIntensity: 0 }),
    skin: flat('#e8b98f'),
    tunics: ['#3f6fb5', '#b54a3f', '#4f8f4a', '#8a55a8', '#c48a2c'].map((c) => flat(c)),
  }
}

const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

/** A ticket's building at its stage; `size` grows with what it weighed (about 1 to 1.7). */
export function building(kind: 'feature' | 'bug', stage: BuildStage, size: number, m: VillageMaterials): THREE.Group {
  const g = new THREE.Group()
  const s = size
  const feature = kind === 'feature'
  const W = (feature ? 1.6 : 1.15) * s
  const D = (feature ? 1.3 : 1.0) * s
  const H = (feature ? 1.05 : 0.8) * s
  g.add(box(W + 0.3, 0.14, D + 0.3, m.stone, 0, 0.07, 0))

  if (stage === 'foundation') {
    // The wood is there, waiting: a pile of logs by the slab.
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, W * 0.8, 6), m.timber)
      log.rotation.z = Math.PI / 2
      log.position.set(0, 0.24 + (i === 2 ? 0.17 : 0), D / 2 + 0.35 + (i === 2 ? 0 : (i - 0.5) * 0.21))
      log.castShadow = true
      g.add(log)
    }
    return g
  }

  const wallH = stage === 'walls' ? H * 0.5 : H
  g.add(box(W, wallH, D, m.wall, 0, 0.14 + wallH / 2, 0))

  if (stage === 'roof' || stage === 'done') {
    if (feature) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(W, D) * 0.82, 0.85 * s, 4), m.roofRed)
      roof.rotation.y = Math.PI / 4
      roof.scale.set(W / Math.max(W, D) * 1.12, 1, D / Math.max(W, D) * 1.12)
      roof.position.y = 0.14 + H + 0.42 * s
      roof.castShadow = true
      g.add(roof)
    } else {
      g.add(box(W + 0.16, 0.12, D + 0.16, m.roofSlate, 0, 0.14 + H + 0.06, 0))
      g.add(box(0.18 * s, 0.45 * s, 0.18 * s, m.stone, W * 0.28, 0.14 + H + 0.3 * s, -D * 0.2))
    }
  }

  if (stage === 'done') {
    g.add(box(0.3 * s, 0.5 * s, 0.04, m.door, 0, 0.14 + 0.25 * s, D / 2 + 0.01))
    for (const x of [-W * 0.3, W * 0.3]) g.add(box(0.26 * s, 0.24 * s, 0.04, m.window, x, 0.14 + H * 0.62, D / 2 + 0.01))
  } else {
    // Scaffolding: four poles and two rails, around what is being raised.
    const top = 0.14 + (stage === 'walls' ? H * 0.8 : H + 0.3)
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, top, 4), m.timber)
      pole.position.set(x * (W / 2 + 0.14), top / 2, z * (D / 2 + 0.14))
      g.add(pole)
    }
    for (const z of [-1, 1]) g.add(box(W + 0.34, 0.04, 0.04, m.timber, 0, top * 0.7, z * (D / 2 + 0.14)))
  }
  return g
}

/** A villager: a tunic, a head, a hat — a session at work. */
export function villager(m: VillageMaterials, tunic: number): THREE.Group {
  const g = new THREE.Group()
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.38, 6), m.tunics[tunic % m.tunics.length])
  body.position.y = 0.19
  body.castShadow = true
  g.add(body)
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), m.skin)
  head.position.y = 0.47
  head.castShadow = true
  g.add(head)
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.12, 6), m.timber)
  hat.position.y = 0.58
  g.add(hat)
  return g
}

/** The « ! » over a villager waiting on you, as a game's quest-giver. */
export function questMark(): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#e8a317'
  x.beginPath()
  x.arc(32, 32, 28, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#ffffff'
  x.font = 'bold 44px system-ui'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('!', 32, 34)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }))
  sprite.scale.set(0.42, 0.42, 1)
  sprite.renderOrder = 10
  return sprite
}
