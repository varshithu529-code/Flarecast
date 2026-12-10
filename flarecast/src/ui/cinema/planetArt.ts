import * as T from 'three'
import { between, keyframes, mix, range } from './timeline'

export type PlanetPose = { x: number; y: number; radius: number; turn: number }

type Keys = ReadonlyArray<readonly [number, number]>

// Shape-preserving cubic interpolation with one shared velocity at each key.
function curve(p: number, keys: Keys) {
  const next = keys.findIndex(([at]) => p < at)
  if (next < 0) return keys.at(-1)![1]
  if (next === 0) return keys[0][1]

  const slope = (i: number) =>
    (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0])

  function tangent(i: number) {
    if (i === 0 || i === keys.length - 1) return 0
    const a = slope(i - 1)
    const b = slope(i)
    return a * b <= 0 ? 0 : 2 * a * b / (a + b)
  }

  const [start, a] = keys[next - 1]
  const [end, b] = keys[next]
  const t = range(p, start, end)
  const tt = t * t
  const ttt = tt * t
  const dt = end - start

  return (2 * ttt - 3 * tt + 1) * a
    + (ttt - 2 * tt + t) * dt * tangent(next - 1)
    + (3 * tt - 2 * ttt) * b
    + (ttt - tt) * dt * tangent(next)
}

export function todayPoses(progress: number, portrait: boolean) {
  const p = Math.min(progress, .946)
  const radius = curve(p, [
    [.38, .001], [.46, .017], [.58, .106], [.72, .39],
    [.83, .89], [.90, 1.24], [.946, 1.39],
  ])
  const horizon = curve(p, [
    [.38, .50], [.59, .44], [.71, .36], [.80, .40], [.90, .57], [.946, .67],
  ])
  const earthX = curve(p, [
    [.38, .79], [.52, .72], [.71, .59], [.84, .535], [.946, .47],
  ])

  return {
    sun: {
      x: curve(p, [[.22, .65], [.33, .46], [.414, .26], [.50, .04], [.63, -.38]]),
      y: curve(p, [[.22, 1.65], [.33, 1.08], [.414, .62], [.52, .42], [.63, .39]]),
      radius: curve(p, [[.22, 1.26], [.33, .75], [.414, .30], [.50, .112], [.63, .034]]),
      turn: curve(p, [[.22, -.05], [.414, .19], [.63, .39]]),
    },
    earth: {
      x: portrait ? mix(earthX, .51, .28) : earthX,
      y: horizon + radius,
      radius,
      turn: curve(p, [[.38, -.75], [.69, -.47], [.84, -.27], [.946, -.12]]),
    },
    light: curve(p, [[.38, -1.28], [.61, -.62], [.76, -.09], [.87, .50], [.946, .64]]),
  }
}

export const orbitPose: PlanetPose = { x: .48, y: 1.51, radius: 1.02, turn: -.31 }

const vertex = /* glsl */ `
  varying vec2 texUV;
  varying vec3 normalInView;
  varying vec3 spherePoint;
  void main() {
    texUV = uv;
    normalInView = normalize(normalMatrix * normal);
    spherePoint = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

const solarFragment = /* glsl */ `
  uniform sampler2D surface;
  uniform float flare;
  uniform float strength;
  varying vec2 texUV;
  varying vec3 normalInView;
  varying vec3 spherePoint;
  void main() {
    vec3 grain = texture2D(surface, texUV).rgb;
    float detail = dot(grain, vec3(.40,.51,.09));
    float mu = clamp(normalize(normalInView).z, 0., 1.);
    float flareKernel = exp(-360. * pow(distance(normalize(spherePoint), normalize(vec3(-.012,.936,.351))), 2.));
    vec3 color = (grain * vec3(.76,.74,.64) + vec3(.021,.006,.001))
      * (.52 + .50 * pow(mu,.42)) * strength;
    color += vec3(1.0,.63,.28) * flare * flareKernel * (.37 + .43 * detail);
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`

const earthFragment = /* glsl */ `
  uniform sampler2D surface;
  uniform sampler2D cloudMap;
  uniform vec3 lightDirection;
  varying vec2 texUV;
  varying vec3 normalInView;
  void main() {
    vec3 normal = normalize(normalInView);
    vec3 surfaceColor = texture2D(surface, texUV).rgb;
    float clouds = texture2D(cloudMap, texUV).r;
    float cloudAlpha = smoothstep(.05,.84,clouds);
    float illumination = dot(normal,normalize(lightDirection));
    float daylight = smoothstep(-.19,.46,illumination);
    vec3 ground = surfaceColor * vec3(.85,.93,1.04);
    vec3 cloudColor = vec3(.55,.62,.69) * (.76 + .24 * clouds);
    float edge = pow(max(0.,1. - normal.z),3.8);
    float glint = pow(max(0.,dot(reflect(-normalize(lightDirection),normal),vec3(0.,0.,1.))),22.);
    vec3 color = mix(ground,cloudColor,cloudAlpha * .94) * (.028 + daylight * .79);
    color += vec3(.008,.018,.038) + vec3(.018,.08,.212) * edge * (.13 + .87 * daylight);
    color += vec3(.06,.10,.16) * glint * (1. - cloudAlpha) * daylight;
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }
`

const limbFragment = /* glsl */ `
  uniform vec3 lightDirection;
  uniform vec3 tint;
  uniform float strength;
  varying vec3 normalInView;
  void main() {
    vec3 n = normalize(normalInView);
    float day = smoothstep(-.38,.45,dot(n,normalize(lightDirection)));
    float falloff = pow(clamp((n.z + .012) / .27, 0., 1.), 1.85);
    gl_FragColor = vec4(tint, falloff * strength * (.18 + .82 * day));
    #include <colorspace_fragment>
  }
`

function neutralTexture(value: number) {
  const texture = new T.DataTexture(new Uint8Array([value, value, value, 255]), 1, 1)
  texture.needsUpdate = true
  return texture
}

export function createPlanet(kind: 'sun' | 'earth') {
  const solar = kind === 'sun'
  const group = new T.Group()
  const sphere = new T.SphereGeometry(1, 96, 72)
  const lightDirection = { value: new T.Vector3(-.74, .37, .54) }
  const surface = { value: neutralTexture(40) as T.Texture }
  const cloudMap = { value: neutralTexture(0) as T.Texture }
  const flare = { value: 0 }
  const material = new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: solar ? solarFragment : earthFragment,
    uniforms: { surface, cloudMap, lightDirection, flare, strength: { value: 1 } },
  })
  const globe = new T.Mesh(sphere, material)
  group.add(globe)

  const glow = new T.Mesh(sphere, new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: limbFragment,
    uniforms: { lightDirection, tint: { value: new T.Color(solar ? '#ff7941' : '#429ff9') }, strength: { value: solar ? .32 : .50 } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }))
  glow.scale.setScalar(solar ? 1.014 : 1.019)
  group.add(glow)


  function setMaps(day: T.Texture, clouds?: T.Texture) {
    surface.value.dispose()
    surface.value = day
    if (clouds) {
      cloudMap.value.dispose()
      cloudMap.value = clouds
    }
  }

    function place(
    pose: PlanetPose,
    aspect: number,
    illumination: number,
    intensity = 0,
    plateOpacity = 0,
  ) {
    group.position.set((pose.x - .5) * aspect, .5 - pose.y, 0)
    group.scale.setScalar(pose.radius)
    globe.rotation.set(solar ? -.045 : .18, pose.turn, solar ? -.045 : -.26)
    lightDirection.value.set(-.81, .37, illumination)
    flare.value = intensity

    if (solar) {
      glow.material.uniforms.strength.value = .32 * (1 - plateOpacity)
      material.uniforms.strength.value = 1 - .12 * plateOpacity
    }
  }

  return { group, place, setMaps, dispose() { surface.value.dispose(); cloudMap.value.dispose() } }
}
