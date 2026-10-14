import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CloudRain, Play, Volume2, VolumeX } from 'lucide-react'
import { cn } from 'cn'
import type { HomeTicket } from '../../shared/home'
import { sunPosition } from '../../shared/sun'
import { assignTrees, TOKENS_PER_TREE, type TreeInfo } from '../../shared/forest'
import { formatTokens, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'

/**
 * The forest of the home page (Theo, 2026-10-14): what Jarvis burnt, as trees. A low-poly island;
 * each 100,000 tokens a ticket went through is a tree burnt down to its stump, the tickets' patches
 * spreading from one hearth, oldest first; a ticket whose session works has trees on fire. The sky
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

export default function Forest({ tickets }: { tickets: HomeTicket[] }): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  const [weather, setWeather] = useState<Weather | null>(null)
  const [rainOn, setRainOn] = useState<boolean | null>(null)
  const [sound, setSound] = useState(false)
  const [hover, setHover] = useState<{ x: number; y: number; info: TreeInfo } | null>(null)
  // « Voir la journée »: the clock runs a whole day in twenty seconds.
  const [dayRun, setDayRun] = useState<number | null>(null)
  const state = useRef({ rain: false, dayRun: null as number | null, weather: null as Weather | null })

  const burnt = tickets.reduce((n, x) => n + (x.tokens > 0 ? Math.max(1, Math.round(x.tokens / TOKENS_PER_TREE)) : 0), 0)
  const count = Math.min(260, Math.max(90, burnt + 50))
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

  // The scene: built once per forest (its size and its trees), then it lives on its own.
  const key = `${count}:${assignTrees(tickets, count).map((x) => x.kind[0] + (x.ticket?.id ?? '')).join('')}`
  useEffect(() => {
    const el = host.current
    if (!el) return
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog('#9ccbe8', 38, 80)
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    camera.position.set(22, 15, 22)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = false
    controls.enableDamping = true
    controls.minDistance = 18
    controls.maxDistance = 42
    controls.maxPolarAngle = 1.32
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.35
    controls.target.set(0, 0.6, 0)

    const rand = seeded(42)
    const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95, ...extra })

    // ── The island and the water around it ──
    const islandGeo = new THREE.CylinderGeometry(12, 8.5, 3.2, 22, 2).toNonIndexed()
    const pos = islandGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      if (y > 1.5) pos.setY(i, y + (Math.sin(pos.getX(i) * 1.3) + Math.cos(pos.getZ(i) * 1.1)) * 0.12)
    }
    islandGeo.computeVertexNormals()
    const grass = flat('#6f9a4a')
    const earth = flat('#7a5a3c')
    const island = new THREE.Mesh(islandGeo, [earth, grass, earth])
    island.position.y = -1.6
    island.receiveShadow = true
    scene.add(island)
    const water = new THREE.Mesh(new THREE.CircleGeometry(70, 48), flat('#3f7ea6', { transparent: true, opacity: 0.92, roughness: 0.4, metalness: 0.1 }))
    water.rotation.x = -Math.PI / 2
    water.position.y = -2.4
    scene.add(water)
    for (let i = 0; i < 9; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + rand() * 0.4, 0), flat('#8a8d90'))
      const a = rand() * Math.PI * 2
      const r = 4 + rand() * 6.5
      rock.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r)
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3)
      rock.castShadow = true
      scene.add(rock)
    }

    // ── The trees: spread over the island, the hearth on one side ──
    const spots: THREE.Vector2[] = []
    let guard = 0
    while (spots.length < count && guard++ < count * 60) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 10.6
      const p = new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
      if (spots.every((q) => q.distanceTo(p) > 0.95)) spots.push(p)
    }
    const hearth = new THREE.Vector2(-6, 4)
    spots.sort((a, b) => a.distanceTo(hearth) - b.distanceTo(hearth))
    const infos = assignTrees(tickets, spots.length)
    const pickables: THREE.Object3D[] = []
    const fires: { group: THREE.Group; light: THREE.PointLight | null; seed: number }[] = []
    const foliageGreen = ['#2f6b3a', '#3a7d43', '#2c5f36', '#467f3c']
    spots.forEach((p, i) => {
      const info = infos[i]
      const g = new THREE.Group()
      const s = 0.7 + rand() * 0.55
      g.position.set(p.x, 0, p.y)
      g.scale.setScalar(s)
      g.rotation.y = rand() * Math.PI
      const round = rand() < 0.22
      if (info.kind === 'burnt') {
        const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.55, 5), flat('#1d1814'))
        stump.position.y = 0.27
        stump.castShadow = true
        g.add(stump)
        const husk = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 5), flat('#2a2522'))
        husk.position.y = 0.9
        husk.rotation.z = (rand() - 0.5) * 0.4
        husk.castShadow = true
        g.add(husk)
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.6, 5), flat('#6b4a2f'))
        trunk.position.y = 0.3
        trunk.castShadow = true
        g.add(trunk)
        const leaf = info.kind === 'burning' ? flat('#ff7a22', { emissive: '#ff4a00', emissiveIntensity: 0.9 }) : flat(foliageGreen[Math.floor(rand() * foliageGreen.length)])
        if (round) {
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), leaf)
          crown.position.y = 1.05
          crown.castShadow = true
          g.add(crown)
        } else {
          for (const [r, h, y] of [
            [0.72, 1.1, 0.95],
            [0.56, 0.95, 1.45],
            [0.38, 0.75, 1.9],
          ] as const) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), leaf)
            cone.position.y = y
            cone.castShadow = true
            g.add(cone)
          }
        }
        if (info.kind === 'burning') {
          const light = fires.length < 4 ? new THREE.PointLight('#ff7a1a', 6, 6, 1.6) : null
          if (light) {
            light.position.y = 1.4
            g.add(light)
          }
          fires.push({ group: g, light, seed: rand() * 10 })
        }
      }
      g.userData.info = info
      g.traverse((o) => (o.userData.tree = g))
      pickables.push(g)
      scene.add(g)
    })

    // ── Fire: embers rising from the trees on fire, smoke above ──
    const EMBERS = 60 * Math.max(1, fires.length)
    const emberGeo = new THREE.BufferGeometry()
    emberGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3))
    const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: '#ffb35a', size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
    embers.visible = fires.length > 0
    scene.add(embers)
    const emberLife = new Float32Array(EMBERS).map(() => rand())

    // ── Rain ──
    const DROPS = 1400
    const rainGeo = new THREE.BufferGeometry()
    const rainPos = new Float32Array(DROPS * 6)
    for (let i = 0; i < DROPS; i++) {
      const x = (rand() - 0.5) * 34
      const y = rand() * 22
      const z = (rand() - 0.5) * 34
      rainPos.set([x, y, z, x + 0.05, y - 0.55, z], i * 6)
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b9cfe0', transparent: true, opacity: 0.45 }))
    scene.add(rain)

    // ── Stars, for the night ──
    const starGeo = new THREE.BufferGeometry()
    const starPos = new Float32Array(500 * 3)
    for (let i = 0; i < 500; i++) {
      const a = rand() * Math.PI * 2
      const e = 0.15 + rand() * 1.3
      starPos.set([Math.cos(a) * Math.cos(e) * 90, Math.sin(e) * 90, Math.sin(a) * Math.cos(e) * 90], i * 3)
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.6, sizeAttenuation: false, transparent: true, opacity: 0 }))
    scene.add(stars)

    // ── Light: the sky, the sun (or the moon) ──
    const hemi = new THREE.HemisphereLight('#cfe8ff', '#4a5a3a', 0.9)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight('#fff3dc', 2.2)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera as THREE.OrthographicCamera
    sc.left = sc.bottom = -16
    sc.right = sc.top = 16
    sun.shadow.bias = -0.0005
    scene.add(sun)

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

    const resize = (): void => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    let frame = 0
    const clock = new THREE.Clock()
    const loop = (): void => {
      frame = requestAnimationFrame(loop)
      const dt = Math.min(0.05, clock.getDelta())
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
        sun.position.set(Math.sin(az) * Math.cos(el2) * 30, Math.sin(el2) * 30, -Math.cos(az) * Math.cos(el2) * 30)
        sun.color.set(elevation < 10 ? '#ffc58a' : '#fff3dc')
        sun.intensity = 2.4 * daylight * (1 - Math.min(0.6, cloud / 160)) * (st.rain ? 0.55 : 1)
      } else {
        // The moon, opposite: a cold, faint light.
        sun.position.set(-Math.sin(az) * 20, 18, Math.cos(az) * 20)
        sun.color.set('#9fb4ff')
        sun.intensity = 0.7
      }
      hemi.intensity = 0.45 + daylight * 0.55
      hemi.color.set(elevation < -6 ? '#3a4a7a' : '#cfe8ff')
      ;(stars.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp((-elevation - 4) / 10, 0, 1) * (1 - cloud / 120)
      water.material.color.set(elevation < -6 ? '#16304a' : '#3f7ea6')
      grass.color.set(st.rain ? '#5f8a40' : '#6f9a4a')

      // Fire: the burning trees flicker, their light breathes, embers rise.
      for (const f of fires) {
        const k = 0.85 + Math.sin(time * 9 + f.seed) * 0.08 + Math.sin(time * 23 + f.seed * 3) * 0.05
        f.group.scale.y = f.group.scale.x * k
        if (f.light) f.light.intensity = (5 + Math.sin(time * 13 + f.seed) * 1.8) * (st.rain ? 0.6 : 1)
      }
      if (fires.length) {
        const a = emberGeo.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < EMBERS; i++) {
          emberLife[i] += dt * (0.5 + (i % 7) * 0.08)
          const f = fires[i % fires.length].group
          if (emberLife[i] > 1) emberLife[i] = 0
          const l = emberLife[i]
          a.setXYZ(i, f.position.x + Math.sin(i * 12.9 + time) * 0.35 * (1 - l), 1.2 + l * 3.2, f.position.z + Math.cos(i * 7.3 + time) * 0.35 * (1 - l))
        }
        a.needsUpdate = true
      }

      // Rain falls, around the camera's island.
      rain.visible = st.rain
      if (st.rain) {
        const a = rainGeo.attributes.position as THREE.BufferAttribute
        const arr = a.array as Float32Array
        for (let i = 0; i < DROPS; i++) {
          let y = arr[i * 6 + 1] - dt * 26
          if (y < -2) y += 22
          arr[i * 6 + 1] = y
          arr[i * 6 + 4] = y - 0.55
        }
        a.needsUpdate = true
      }
      controls.update()
      renderer.render(scene, camera)
    }
    loop()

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
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
    // The scene is rebuilt only when the forest changes (its size, its trees).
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
    <section className="relative h-[380px] overflow-hidden rounded-xl border bg-surface-panneau">
      <div ref={host} className="absolute inset-0" />
      <div className="pointer-events-none absolute top-4 left-4 flex max-w-[60%] flex-col gap-1 rounded-lg bg-black/35 px-3 py-2 text-white backdrop-blur-md">
        <span className="text-ui font-semibold">{t('forest.title')}</span>
        <span className="text-note text-white/80">
          {t('forest.burnt', { count: burnt })} · {t('forest.unit', { tokens: formatTokens(TOKENS_PER_TREE) })}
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
              <span className="font-medium">{shortId(hover.info.ticket!.projectName, hover.info.ticket!.number)}</span> · {hover.info.kind === 'burning' ? t('forest.burningNow') : t('forest.burntBy')}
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
