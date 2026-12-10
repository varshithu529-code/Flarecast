import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { art } from './assets'
import { createPlanet, orbitPose, todayPoses } from './planetArt'
import { between, mix } from './timeline'
import { createWorksite, lighting } from './worksite'
import type { View } from './worksite'
import { solarFrame, SOLAR_HANDOFF } from './solarPlateArt'

export type Shot = { mode: 'today' | 'learn'; progress: number; chapter: number; view: View }

export function shotName(shot: Shot) {
  if (shot.mode === 'today') return 'journey'
  if (shot.chapter === 0 && shot.progress >= .19 && shot.progress < .83) return 'solar'
  if (shot.chapter === 1) return 'transit'
  return 'orbit'
}

function release(scene: T.Object3D) {
  const resources = new Set<T.Material | T.BufferGeometry | T.Texture>()
  scene.traverse(object => {
    if (!(object instanceof T.Mesh || object instanceof T.Line)) return
    resources.add(object.geometry)
    for (const material of [].concat(object.material)) {
      resources.add(material)
      for (const value of Object.values(material)) if (value instanceof T.Texture) resources.add(value)
    }
  })
  for (const resource of resources) resource.dispose()
}

export function createVisual(canvas: HTMLCanvasElement, mode: Shot['mode'], ready: () => void, fail: () => void) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0, 0)
  renderer.autoClear = false
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = .98

  const planets = new T.Scene()
  const camera = new T.OrthographicCamera(-.5, .5, .5, -.5, .03, 20)
  camera.position.z = 5
  const earth = createPlanet('earth')
  const sun = createPlanet('sun')
  planets.add(sun.group, earth.group)

  const crew = mode === 'learn' ? createWorksite() : null
  const observing = mode === 'learn' ? new T.Scene() : null
  if (observing) {
    lighting(observing)
    const instrumentFill = new T.DirectionalLight('#c1dbf7', 1.85)
    instrumentFill.position.set(4, 2, 6)
    observing.add(instrumentFill)
  }
  const satellite = new T.Group()
  const satellitePivot = new T.Group()
  satellite.add(satellitePivot)
  observing?.add(satellite)

  let disposed = false
  let loaded = false
  let shaderFailed = false
  let inspect: Shot | undefined
  let width = 1
  let height = 1
  let animation = 0

  renderer.debug.onShaderError = () => {
    shaderFailed = true
    loaded = false
    if (!disposed) fail()
  }

  const textureLoader = new T.TextureLoader()
  async function texture(src: string, color: boolean) {
    const value = await textureLoader.loadAsync(src)
    if (disposed) { value.dispose(); return value }
    if (color) value.colorSpace = T.SRGBColorSpace
    value.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return value
  }

  const models = new GLTFLoader()
  function model(src: string, apply: (group: T.Group) => void) {
    return models.loadAsync(src).then(({ scene }) => {
      if (disposed) release(scene)
      else apply(scene)
    })
  }

  const tasks: Promise<unknown>[] = [
    texture(art.solar, true).then(value => { if (!disposed) sun.setMaps(value) }),
    Promise.all([texture(art.earth, true), texture(art.clouds, false)]).then(([day, cloud]) => {
      if (!disposed) earth.setMaps(day, cloud)
    }),
  ]
  if (crew) tasks.push(
    model(art.suit, crew.addSuit),
    model(art.station, crew.addStation),
    model(art.satellite, gltf => {
      const bounds = new T.Box3().setFromObject(gltf)
      gltf.position.sub(bounds.getCenter(new T.Vector3()))
      const size = bounds.getSize(new T.Vector3())
      satellitePivot.scale.setScalar(.37 / Math.max(size.x, size.y, size.z))
      satellitePivot.add(gltf)
    }),
  )

  void Promise.all(tasks).then(() => {
    if (disposed) return
    if (inspect) draw(inspect)
    if (!shaderFailed) { loaded = true; ready() }
  }).catch(() => { if (!disposed) fail() })

  function draw(shot: Shot) {
    const aspect = width / height
    const portrait = aspect < 1
    const cut = shotName(shot)
    const p = shot.progress
    let lit = .59
        const drift = cut === 'journey'
      ? between(p, SOLAR_HANDOFF, .61) * (1 - between(p, .66, .92))
      : 0

    camera.position.set(.055 * drift, -.011 * drift, 5)
    camera.rotation.z = -.042 * drift
    camera.zoom = 1 - .065 * drift
    camera.updateProjectionMatrix()
    earth.group.visible = cut !== 'solar'
    sun.group.visible = cut !== 'orbit'

    if (cut === 'journey') {
      const pose = todayPoses(p, portrait)
      earth.group.visible = p >= .38
      sun.group.visible = p < .63

      const plate = p < SOLAR_HANDOFF
        ? solarFrame(width, height, p, pose.sun)
        : undefined
      const afterglow = .12 * between(p, .25, .37) * (1 - between(p, .395, .54))

      sun.place(plate?.sun ?? pose.sun, aspect, pose.light, afterglow, plate?.opacity)
      earth.place(pose.earth, aspect, pose.light)
    } else if (cut === 'solar') {
      const placement = solarFrame(width, height, p, todayPoses(p, portrait).sun, true)
      sun.place(placement.sun, aspect, lit)
    } else if (cut === 'transit') {
      sun.place({
        x: portrait ? .22 : .21,
        y: .40,
        radius: portrait ? .096 : .118,
        turn: .10,
      }, aspect, lit, .32)
      earth.place({ x: .80, y: .40, radius: portrait ? .066 : .084, turn: -.47 }, aspect, -.02)
    } else {
      lit = .44
      earth.place({ ...orbitPose, x: portrait ? .48 : .50 }, aspect, lit)
    }

    renderer.clear()
    renderer.render(planets, camera)
    if (cut === 'orbit' && crew) {
      renderer.clearDepth()
      renderer.render(crew.scene, crew.view(shot.view, aspect))
    }
    if (cut === 'transit' && observing) {
      const beat = between(p, .52, .70)
      satellite.visible = beat > 0
      satellite.position.set((portrait ? -.21 : -.025) * aspect, portrait ? -.089 : -.13, 0)
      satellite.rotation.set(.96, .26 + p * .57, -.29)
      satellite.scale.setScalar((portrait ? .61 : .86) * mix(.67, 1, beat))
      renderer.clearDepth()
      renderer.render(observing, camera)
    }
  }

  function schedule() {
    cancelAnimationFrame(animation)
    animation = requestAnimationFrame(() => {
      if (!disposed && loaded && inspect && !document.hidden) draw(inspect)
    })
  }

  const lost = (event: Event) => {
    event.preventDefault()
    loaded = false
    fail()
  }
  canvas.addEventListener('webglcontextlost', lost)
  document.addEventListener('visibilitychange', schedule)

  return {
    resize(w: number, h: number) {
      width = Math.max(1, w)
      height = Math.max(1, h)
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 640 ? 1.65 : 1.60))
      renderer.setSize(width, height, false)
      camera.left = -width / height / 2
      camera.right = width / height / 2
      camera.updateProjectionMatrix()
      schedule()
    },
    frame(shot: Shot) { inspect = shot; if (loaded && !document.hidden) draw(shot) },
    dispose() {
      disposed = true
      cancelAnimationFrame(animation)
      canvas.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('visibilitychange', schedule)
      earth.dispose()
      sun.dispose()
      for (const scene of [planets, crew?.scene, observing]) if (scene) release(scene)
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
