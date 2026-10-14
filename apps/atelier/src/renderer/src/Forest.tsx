import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CloudRain, Dices, Play, Volume2, VolumeX } from 'lucide-react'
import { cn } from 'cn'
import type { HomeTicket } from '../../shared/home'
import { sunPosition } from '../../shared/sun'
import { fbm } from '../../shared/noise'
import { assignTrees, TOKENS_PER_TREE, type TreeInfo } from '../../shared/forest'
import { formatTokens, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'

/**
 * The forest of the home page (Theo, 2026-10-14): what Jarvis took, as trees. A low-poly forest as far
 * as the eye can see; each 100,000 tokens a ticket went through is a tree cut — a stump, its trunk
 * lying beside it —, the cuts spreading into a clearing, oldest ticket first; a ticket whose session
 * works has a tree being cut. The sky
 * is the real one: the sun where it stands for the place and the hour, the weather outside (rain,
 * clouds). A unit of play, not a carbon account: the hover says so.
 */


type Weather = Awaited<ReturnType<Window['atelier']['weather']>>

/** WMO weather codes that mean rain (drizzle, rain, showers, storms). */
const RAINY = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])

/** A random stream that gives the same island every time. */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

/** The sky's colour for the sun's height, greyed by clouds and rain. */
function skyColor(elevation: number, cloud: number, rain: boolean): THREE.Color {
  const night = new THREE.Color('#0b1022')
  const dusk = new THREE.Color('#e8875b')
  const golden = new THREE.Color('#f2c38a')
  const day = new THREE.Color('#9ccbe8')
  let c: THREE.Color
  if (elevation < -12) c = night.clone()
  else if (elevation < -2) c = night.clone().lerp(dusk, (elevation + 12) / 10)
  else if (elevation < 8) c = dusk.clone().lerp(golden, (elevation + 2) / 10)
  else c = golden.clone().lerp(day, Math.min(1, (elevation - 8) / 14))
  const grey = new THREE.Color(elevation < -6 ? '#141821' : '#8d949c')
  c.lerp(grey, Math.min(0.75, (cloud / 100) * 0.55 + (rain ? 0.3 : 0)))
  return c
}

export default function Forest({ tickets, full = false }: { tickets: HomeTicket[]; /** the whole height, edge to edge (the home's right half) */ full?: boolean }): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const [weather, setWeather] = useState<Weather | null>(null)
  const [rainOn, setRainOn] = useState<boolean | null>(null)
  const [sound, setSound] = useState(false)
  const [hover, setHover] = useState<{ x: number; y: number; info: TreeInfo } | null>(null)
  // « Voir la journée »: the clock runs a whole day in twenty seconds.
  const [dayRun, setDayRun] = useState<number | null>(null)
  const state = useRef({ rain: false, dayRun: null as number | null, weather: null as Weather | null })
  // The world's seed, as in Minecraft: the same seed, the same land; kept from one opening to the next.
  const [seed, setSeedRaw] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('jarvis.forest.seed'))
      if (Number.isInteger(v) && v > 0) return v
    } catch {
      /* private window */
    }
    return 1 + Math.floor(Math.random() * 999_999)
  })
  const setSeed = (v: number): void => {
    try {
      localStorage.setItem('jarvis.forest.seed', String(v))
    } catch {
      /* not kept */
    }
    setSeedRaw(v)
  }

  const cut = tickets.reduce((n, x) => n + (x.tokens > 0 ? Math.max(1, Math.round(x.tokens / TOKENS_PER_TREE)) : 0), 0)
  const count = Math.min(300, Math.max(140, cut + 80))
  const heaviest = [...tickets].sort((a, b) => b.tokens - a.tokens)[0]
  const rainy = !!weather && ((weather.code !== null && RAINY.has(weather.code)) || weather.precipitation > 0)
  const raining = rainOn ?? rainy
  state.current.rain = raining
  state.current.dayRun = dayRun
  state.current.weather = weather

  useEffect(() => {
    if (typeof window.atelier.weather !== 'function') return
    const read = (): void => void window.atelier.weather().then(setWeather).catch(() => undefined)
    read()
    const timer = setInterval(read, 15 * 60_000)
    return () => clearInterval(timer)
  }, [])

  // The scene: built once per forest (its size and its cut trees), then it lives on its own.
  const key = `${seed}:${count}:${assignTrees(tickets, count).map((x) => x.kind[0] + (x.ticket?.id ?? '')).join('')}`
  useEffect(() => {
    const el = host.current
    if (!el) return
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    // Light on the machine (Theo, 2026-10-14): a capped resolution, finer shadows not needed.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    // The fog swallows the far trees: the forest goes on past the horizon.
    // Seen from above, isometric, as in Age of Empires (Theo, 2026-10-14): an orthographic camera at
    // 45°, still; the wheel zooms, nothing turns.
    scene.fog = new THREE.Fog('#9ccbe8', 150, 330)
    const VIEW = 13
    const camera = new THREE.OrthographicCamera(-VIEW, VIEW, VIEW, -VIEW, 0.1, 600)
    camera.position.set(110, 92, 110)
    camera.lookAt(0, 0, 0)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableRotate = false
    // Grab the land and drag it, as on a strategy map; it slides along the ground, never up.
    controls.enablePan = true
    controls.screenSpacePanning = false
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }
    controls.enableDamping = true
    controls.minZoom = 0.6
    controls.maxZoom = 2.4
    controls.target.set(0, 0, 0)

    const rand = seeded(seed)
    const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95, ...extra })

    // ── The land, made from the seed: hills, valleys, lakes; the clearing flattened at its heart ──
    const WATER = -1.2
    // Mountains rise with distance: sharp ridges (folded noise) that make a range on the horizon.
    const ridge = (x: number, z: number): number => 1 - Math.abs(fbm(x / 38, z / 38, seed + 21) * 2 - 1)
    const raw = (x: number, z: number): number => {
      const r = Math.hypot(x, z)
      const hills = (fbm(x / 48, z / 48, seed) - 0.47) * 18 + (fbm(x / 11, z / 11, seed + 7) - 0.5) * 1.6
      const range = THREE.MathUtils.smoothstep(r, 60, 170) * ridge(x, z) ** 2 * 46
      return hills + range
    }
    const lift = Math.max(0, WATER + 1.6 - raw(0, 0))
    const heightAt = (x: number, z: number): number => {
      const f = THREE.MathUtils.smoothstep(Math.hypot(x, z), 13, 26)
      return (raw(0, 0) + (raw(x, z) - raw(0, 0)) * f + lift * (1 - f * 0.4)) * 1
    }
    const SIZE = 520
    const SEG = 150
    const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)
    groundGeo.rotateX(-Math.PI / 2)
    const gp = groundGeo.attributes.position
    // Shared vertices take one height each: no cracks between the faces.
    for (let i = 0; i < gp.count; i++) gp.setY(i, heightAt(gp.getX(i), gp.getZ(i)))
    const faceted = groundGeo.toNonIndexed()
    groundGeo.dispose()
    // Each face coloured by its height: sand by the water, grass, darker up the slopes, rock on top.
    const fp = faceted.attributes.position
    const colors = new Float32Array(fp.count * 3)
    const col = new THREE.Color()
    for (let i = 0; i < fp.count; i += 3) {
      const y = (fp.getY(i) + fp.getY(i + 1) + fp.getY(i + 2)) / 3
      const jitter = (fbm(fp.getX(i) / 3, fp.getZ(i) / 3, seed + 3) - 0.5) * 0.06
      if (y < WATER + 0.35) col.set('#cdb98a')
      else if (y < WATER + 5) col.set('#6f9a4a')
      else if (y < WATER + 9) col.set('#58823f')
      else if (y < WATER + 13) col.set('#6d7064')
      else if (y < WATER + 24) col.set('#8b8f86')
      else col.set('#eef2f5')
      col.offsetHSL(0, 0, jitter)
      for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (i + k) * 3)
    }
    faceted.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    faceted.computeVertexNormals()
    const grass = flat('#ffffff', { vertexColors: true })
    const ground = new THREE.Mesh(faceted, grass)
    ground.receiveShadow = true
    scene.add(ground)
    const water = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), flat('#3f7ea6', { transparent: true, opacity: 0.85, roughness: 0.35, metalness: 0.1 }))
    water.rotation.x = -Math.PI / 2
    water.position.y = WATER
    scene.add(water)
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2
      const r = 6 + rand() * 30
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (heightAt(x, z) < WATER + 0.3) continue
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + rand() * 0.6, 0), flat('#8a8d90'))
      rock.position.set(x, heightAt(x, z) + 0.1, z)
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3)
      rock.castShadow = true
      scene.add(rock)
    }

    // ── The near trees, one by one: the clearing where the cut ones are ──
    const spots: THREE.Vector2[] = []
    let guard = 0
    while (spots.length < count && guard++ < count * 80) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 17
      const p = new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
      if (heightAt(p.x, p.y) > WATER + 0.4 && spots.every((q) => q.distanceTo(p) > 1.05)) spots.push(p)
    }
    spots.sort((a, b) => a.length() - b.length())
    const infos = assignTrees(tickets, spots.length)
    const pickables: THREE.Object3D[] = []
    const cutting: { group: THREE.Group; seed: number }[] = []
    const greens = ['#2f6b3a', '#3a7d43', '#2c5f36', '#467f3c']
    const bark = flat('#6b4a2f')
    const wood = flat('#c9a46b')
    // One set of shapes for every near tree, not one per tree.
    const G = {
      stump: new THREE.CylinderGeometry(0.17, 0.2, 0.32, 7),
      face: new THREE.CylinderGeometry(0.165, 0.165, 0.02, 7),
      log: new THREE.CylinderGeometry(0.13, 0.16, 1.6, 6),
      end: new THREE.CylinderGeometry(0.155, 0.155, 0.02, 6),
      trunk: new THREE.CylinderGeometry(0.11, 0.16, 0.6, 5),
      crown: new THREE.IcosahedronGeometry(0.62, 0),
      cones: [new THREE.ConeGeometry(0.72, 1.1, 6), new THREE.ConeGeometry(0.56, 0.95, 6), new THREE.ConeGeometry(0.38, 0.75, 6)],
    }
    const leaves = greens.map((c) => flat(c))
    spots.forEach((p, i) => {
      const info = infos[i]
      const g = new THREE.Group()
      const s = 0.75 + rand() * 0.55
      g.position.set(p.x, heightAt(p.x, p.y), p.y)
      g.scale.setScalar(s)
      g.rotation.y = rand() * Math.PI * 2
      if (info.kind === 'cut') {
        // A stump, its cut face light, and the trunk lying beside it.
        const stump = new THREE.Mesh(G.stump, bark)
        stump.position.y = 0.16
        stump.castShadow = true
        g.add(stump)
        const face = new THREE.Mesh(G.face, wood)
        face.position.y = 0.33
        g.add(face)
        const log = new THREE.Mesh(G.log, bark)
        log.rotation.z = Math.PI / 2
        log.position.set(0.95, 0.14, 0.1)
        log.castShadow = true
        g.add(log)
        const end = new THREE.Mesh(G.end, wood)
        end.rotation.z = Math.PI / 2
        end.position.set(1.76, 0.14, 0.1)
        g.add(end)
      } else {
        const trunk = new THREE.Mesh(G.trunk, bark)
        trunk.position.y = 0.3
        trunk.castShadow = true
        g.add(trunk)
        const leaf = leaves[Math.floor(rand() * leaves.length)]
        if (rand() < 0.22) {
          const crown = new THREE.Mesh(G.crown, leaf)
          crown.position.y = 1.05
          crown.castShadow = true
          g.add(crown)
        } else {
          for (const [k, y] of [
            [0, 0.95],
            [1, 1.45],
            [2, 1.9],
          ] as const) {
            const cone = new THREE.Mesh(G.cones[k], leaf)
            cone.position.y = y
            cone.castShadow = true
            g.add(cone)
          }
        }
        if (info.kind === 'cutting') cutting.push({ group: g, seed: rand() * 10 })
      }
      g.userData.info = info
      g.traverse((o) => (o.userData.tree = g))
      pickables.push(g)
      scene.add(g)
    })

    // ── The forest beyond, from the seed: dense woods and open meadows, pines up high and round
    // trees down low; thousands of trees, one draw per layer ──
    const pines: THREE.Matrix4[] = []
    const rounds: THREE.Matrix4[] = []
    const pineTint: THREE.Color[] = []
    const roundTint: THREE.Color[] = []
    const q = new THREE.Quaternion()
    for (let i = 0; i < 9000 && pines.length + rounds.length < 3200; i++) {
      const a = rand() * Math.PI * 2
      const r = 17.5 + Math.pow(rand(), 0.75) * 140
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const y = heightAt(x, z)
      if (y < WATER + 0.4 || y > WATER + 11) continue
      const woods = fbm(x / 22, z / 22, seed + 99)
      if (woods < 0.46 && rand() > 0.06) continue
      const sc = 0.8 + rand() * 0.9
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2)
      const mat = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sc, sc * (0.9 + rand() * 0.4), sc))
      const low = y < WATER + 3.5 && fbm(x / 9, z / 9, seed + 5) > 0.5
      if (low) {
        rounds.push(mat)
        roundTint.push(new THREE.Color(['#4f8a3c', '#5c9444', '#467f3c'][i % 3]))
      } else {
        pines.push(mat)
        pineTint.push(new THREE.Color(greens[i % greens.length]))
      }
    }
    const farLeaf = flat('#ffffff')
    const pineLayers = [
      new THREE.ConeGeometry(0.72, 1.1, 6).translate(0, 0.95, 0),
      new THREE.ConeGeometry(0.56, 0.95, 6).translate(0, 1.45, 0),
      new THREE.ConeGeometry(0.38, 0.75, 6).translate(0, 1.9, 0),
    ].map((geo) => new THREE.InstancedMesh(geo, farLeaf, pines.length))
    const roundCrowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.66, 0).translate(0, 1.05, 0), farLeaf, rounds.length)
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.6, 5).translate(0, 0.3, 0)
    const pineTrunks = new THREE.InstancedMesh(trunkGeo, bark, pines.length)
    const roundTrunks = new THREE.InstancedMesh(trunkGeo, bark, rounds.length)
    pines.forEach((mat, i) => {
      for (const l of pineLayers) {
        l.setMatrixAt(i, mat)
        l.setColorAt(i, pineTint[i])
      }
      pineTrunks.setMatrixAt(i, mat)
    })
    rounds.forEach((mat, i) => {
      roundCrowns.setMatrixAt(i, mat)
      roundCrowns.setColorAt(i, roundTint[i])
      roundTrunks.setMatrixAt(i, mat)
    })
    for (const l of [...pineLayers, roundCrowns, pineTrunks, roundTrunks]) {
      l.castShadow = true
      l.receiveShadow = true
      scene.add(l)
    }

    // ── Wood chips flying from the tree being cut ──
    const CHIPS = 50 * Math.max(1, cutting.length)
    const chipGeo = new THREE.BufferGeometry()
    chipGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CHIPS * 3), 3))
    const chips = new THREE.Points(chipGeo, new THREE.PointsMaterial({ color: '#d8b27a', size: 0.09 }))
    chips.visible = cutting.length > 0
    scene.add(chips)
    const chipLife = new Float32Array(CHIPS).map(() => rand())

    // ── Rain ──
    const DROPS = 1800
    const rainGeo = new THREE.BufferGeometry()
    const rainPos = new Float32Array(DROPS * 6)
    for (let i = 0; i < DROPS; i++) {
      const x = (rand() - 0.5) * 44
      const y = rand() * 24
      const z = (rand() - 0.5) * 44
      rainPos.set([x, y, z, x + 0.05, y - 0.55, z], i * 6)
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b9cfe0', transparent: true, opacity: 0.45 }))
    scene.add(rain)

    // ── Stars, for the night ──
    const starGeo = new THREE.BufferGeometry()
    const starPos = new Float32Array(600 * 3)
    for (let i = 0; i < 600; i++) {
      const a = rand() * Math.PI * 2
      const e = 0.12 + rand() * 1.3
      starPos.set([Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180], i * 3)
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }))
    scene.add(stars)

    // ── Light: the sky, the sun (or the moon) ──
    const hemi = new THREE.HemisphereLight('#cfe8ff', '#4a5a3a', 0.9)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight('#fff3dc', 2.2)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const sc = sun.shadow.camera as THREE.OrthographicCamera
    sc.left = sc.bottom = -40
    sc.right = sc.top = 40
    sc.far = 160
    sun.shadow.bias = -0.0005
    scene.add(sun)
    scene.add(sun.target)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const onMove = (e: PointerEvent): void => {
      const r = renderer.domElement.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(pickables, true)[0]
      const tree = hit?.object.userData.tree as THREE.Group | undefined
      setHover(tree ? { x: e.clientX - r.left, y: e.clientY - r.top, info: tree.userData.info as TreeInfo } : null)
    }
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerleave', () => setHover(null))

    // Something changed since the last frame (a resize, a zoom): draw it at once.
    let dirty = true
    const resize = (): void => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h)
      const aspect = w / h
      camera.left = -VIEW * aspect
      camera.right = VIEW * aspect
      camera.top = VIEW
      camera.bottom = -VIEW
      camera.updateProjectionMatrix()
      dirty = true
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    let frame = 0
    const clock = new THREE.Clock()
    let last = 0
    // While the person moves the view, and half a second after (the damping), every frame counts.
    let touchedUntil = 0
    const touched = (): void => {
      touchedUntil = performance.now() + 600
    }
    controls.addEventListener('start', touched)
    controls.addEventListener('change', () => {
      touched()
      // The world has an edge: the view stays well inside it.
      const off = new THREE.Vector2(controls.target.x, controls.target.z)
      if (off.length() > 110) {
        off.setLength(110)
        const dx = off.x - controls.target.x
        const dz = off.y - controls.target.z
        controls.target.x += dx
        controls.target.z += dz
        camera.position.x += dx
        camera.position.z += dz
      }
    })
    renderer.domElement.addEventListener('wheel', touched, { passive: true })
    renderer.domElement.addEventListener('pointerdown', touched)
    const loop = (ms: number): void => {
      frame = requestAnimationFrame(loop)
      // Thirty frames a second while something moves (rain, a tree being cut, the day running); one a
      // second otherwise, for the sun; nothing at all while the window is hidden.
      const moving = state.current.rain || state.current.dayRun !== null || cutting.length > 0
      const handled = ms < touchedUntil
      if (document.hidden || (!handled && ms - last < (moving || dirty ? 32 : 1000))) return
      last = ms
      dirty = false
      const dt = Math.min(0.08, clock.getDelta())
      const time = clock.elapsedTime
      const st = state.current
      const w = st.weather
      // The moment: now, or the day running in twenty seconds.
      const now = new Date()
      if (st.dayRun !== null) {
        const p = ((Date.now() - st.dayRun) / 20_000) % 1
        now.setHours(0, 0, 0, 0)
        now.setTime(now.getTime() + p * 86_400_000)
      }
      const { elevation, azimuth } = sunPosition(now, w?.lat ?? 48.86, w?.lon ?? 2.35)
      const cloud = w?.cloud ?? 20
      const sky = skyColor(elevation, cloud, st.rain)
      scene.background = sky
      ;(scene.fog as THREE.Fog).color.copy(sky)
      const daylight = THREE.MathUtils.clamp((elevation + 6) / 30, 0, 1)
      const az = (azimuth * Math.PI) / 180
      const el2 = (Math.max(elevation, 8) * Math.PI) / 180
      if (elevation > -4) {
        sun.position.set(Math.sin(az) * Math.cos(el2) * 50, Math.sin(el2) * 50, -Math.cos(az) * Math.cos(el2) * 50)
        sun.color.set(elevation < 10 ? '#ffc58a' : '#fff3dc')
        sun.intensity = 2.4 * daylight * (1 - Math.min(0.6, cloud / 160)) * (st.rain ? 0.55 : 1)
      } else {
        // The moon, opposite: a cold, faint light.
        sun.position.set(-Math.sin(az) * 30, 30, Math.cos(az) * 30)
        sun.color.set('#9fb4ff')
        sun.intensity = 0.7
      }
      hemi.intensity = 0.45 + daylight * 0.55
      hemi.color.set(elevation < -6 ? '#3a4a7a' : '#cfe8ff')
      ;(stars.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp((-elevation - 4) / 10, 0, 1) * (1 - cloud / 120)
      grass.color.set(st.rain ? '#e4ece0' : '#ffffff')

      // The tree being cut shivers at each blow; chips fly from its foot.
      for (const c of cutting) {
        const blow = Math.max(0, Math.sin(time * 6 + c.seed)) ** 8
        c.group.rotation.z = blow * 0.06
      }
      if (cutting.length) {
        const a = chipGeo.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < CHIPS; i++) {
          chipLife[i] += dt * (0.9 + (i % 5) * 0.15)
          if (chipLife[i] > 1) chipLife[i] = 0
          const l = chipLife[i]
          const g = cutting[i % cutting.length].group
          const ang = i * 2.4
          a.setXYZ(i, g.position.x + Math.cos(ang) * l * 1.2, g.position.y + 0.35 + Math.sin(l * Math.PI) * 0.9, g.position.z + Math.sin(ang) * l * 1.2)
        }
        a.needsUpdate = true
      }

      // Rain falls around the clearing.
      rain.visible = st.rain
      if (st.rain) {
        const a = rainGeo.attributes.position as THREE.BufferAttribute
        const arr = a.array as Float32Array
        for (let i = 0; i < DROPS; i++) {
          let y = arr[i * 6 + 1] - dt * 26
          if (y < -2) y += 24
          arr[i * 6 + 1] = y
          arr[i * 6 + 4] = y - 0.55
        }
        a.needsUpdate = true
      }
      controls.update()
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      controls.dispose()
      renderer.domElement.removeEventListener('pointermove', onMove)
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      // The GPU gets its memory back at once, not when the page is collected.
      renderer.dispose()
      renderer.forceContextLoss()
      el.removeChild(renderer.domElement)
    }
    // The scene is rebuilt only when the forest changes (its size, its cut trees).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // The sound of rain, made here (filtered noise): only while it rains and the person asked for it.
  useEffect(() => {
    if (!sound || !raining) return
    const ctx = new AudioContext()
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5 + white * 0.25
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 1.5)
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start()
    return () => void ctx.close()
  }, [sound, raining])

  const sunNow = weather ? sunPosition(new Date(), weather.lat, weather.lon) : null
  return (
    <section className={cn('relative overflow-hidden bg-surface-panneau', full ? 'h-full' : 'h-[380px] rounded-xl border')}>
      <div ref={host} className="absolute inset-0" />
      <div className={cn('pointer-events-none absolute flex max-w-[60%] flex-col gap-1 rounded-lg bg-black/35 px-3 py-2 text-white backdrop-blur-md', full ? 'bottom-4 left-4' : 'top-4 left-4')}>
        <span className="text-ui font-semibold">{t('forest.title')}</span>
        <span className="text-note text-white/80">
          {t('forest.cut', { count: cut })} · {t('forest.unit', { tokens: formatTokens(TOKENS_PER_TREE) })}
        </span>
        {heaviest && heaviest.tokens > 0 && (
          <span className="text-note text-white/70">{t('forest.heaviest', { ticket: shortId(heaviest.projectName, heaviest.number), count: Math.max(1, Math.round(heaviest.tokens / TOKENS_PER_TREE)) })}</span>
        )}
      </div>
      {weather && (
        <div className="pointer-events-none absolute top-4 right-4 rounded-lg bg-black/35 px-3 py-2 text-right text-note text-white/85 backdrop-blur-md">
          <span className="block font-medium text-white">
            {weather.name}
            {weather.temperature !== null && ` · ${Math.round(weather.temperature)} °C`}
          </span>
          <span>
            {raining ? t('forest.rain') : (weather.cloud ?? 0) > 70 ? t('forest.cloudy') : sunNow && sunNow.elevation < -6 ? t('forest.night') : t('forest.clear')}
          </span>
        </div>
      )}
      <div className="absolute right-4 bottom-4 flex gap-1.5">
        <ForestButton active={false} onClick={() => setSeed(1 + Math.floor(Math.random() * 999_999))} label={t('forest.seed', { seed: seed.toLocaleString('fr-FR') })}>
          <Dices className="size-3.5" />
        </ForestButton>
        <ForestButton active={dayRun !== null} onClick={() => setDayRun(dayRun === null ? Date.now() : null)} label={t('forest.day')}>
          <Play className="size-3.5" />
        </ForestButton>
        <ForestButton active={raining} onClick={() => setRainOn(!raining)} label={t('forest.rainToggle')}>
          <CloudRain className="size-3.5" />
        </ForestButton>
        <ForestButton active={sound && raining} onClick={() => setSound(!sound)} label={t('forest.sound')} disabled={!raining}>
          {sound ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
        </ForestButton>
      </div>
      {hover && (
        <div className="pointer-events-none absolute z-10 rounded-md bg-black/75 px-2.5 py-1.5 text-note text-white shadow-lg" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          {hover.info.kind === 'alive' ? (
            t('forest.alive')
          ) : (
            <>
              <span className="font-medium">{shortId(hover.info.ticket!.projectName, hover.info.ticket!.number)}</span> · {hover.info.kind === 'cutting' ? t('forest.cuttingNow') : t('forest.cutBy')}
              <span className="block max-w-[260px] truncate text-white/70">{hover.info.ticket!.title}</span>
              <span className="block text-white/60">{t('forest.hint')}</span>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function ForestButton({ active, onClick, label, disabled, children }: { active: boolean; onClick: () => void; label: string; disabled?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-note backdrop-blur-md transition-colors disabled:opacity-40',
        active ? 'bg-white/90 text-black' : 'bg-black/35 text-white hover:bg-black/50',
      )}
    >
      {children}
      {label}
    </button>
  )
}
