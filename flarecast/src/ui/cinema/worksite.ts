import * as T from 'three'

type V = readonly [number, number, number]
export type View = 'helmet' | 'exterior'

function metal(color: string, roughness = .58, metalness = .36) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}

function tube(group: T.Group, points: V[], radius: number, material: T.Material) {
  const path = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)))
  const mesh = new T.Mesh(new T.TubeGeometry(path, 48, radius, 9, false), material)
  group.add(mesh)
  return mesh
}

function cuboid(group: T.Group, size: V, position: V, material: T.Material) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material)
  mesh.position.set(...position)
  group.add(mesh)
  return mesh
}

function cylinder(group: T.Group, radius: number, length: number, xyz: V, material: T.Material) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 48), material)
  mesh.rotation.z = Math.PI / 2
  mesh.position.set(...xyz)
  group.add(mesh)
  return mesh
}

function foilTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#bec6cc'
  ctx.fillRect(0, 0, 512, 512)
  let seed = 374
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let index = 0; index < 3500; index++) {
    const color = 115 + Math.floor(random() * 132)
    ctx.fillStyle = `rgba(${color},${color},${color},.22)`
    ctx.fillRect(random() * 512, random() * 512, 12 + random() * 37, 1 + random() * 3)
  }
  for (let index = 0; index < 7; index++) {
    const y = index * 85
    ctx.fillStyle = '#6f7f89'
    ctx.fillRect(0, y, 512, 3)
    ctx.fillStyle = '#ccd7dc'
    ctx.fillRect(0, y + 4, 512, 4)
    for (let x = 7; x < 512; x += 14) {
      ctx.fillStyle = '#64747e'
      ctx.fillRect(x, y + 2, 2, 2)
    }
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(3, 2)
  texture.anisotropy = 4
  return texture
}

function solarCells() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#48342d'
  ctx.fillRect(0, 0, 384, 512)
  for (let row = 0; row < 25; row++) for (let col = 0; col < 14; col++) {
    const x = 5 + col * 27, y = 5 + row * 20
    const level = 12 + (row * 13 + col * 17) % 18
    const grad = ctx.createLinearGradient(x, y, x + 25, y + 17)
    grad.addColorStop(0, `rgb(${level + 35},${level + 24},${level + 49})`)
    grad.addColorStop(1, `rgb(${level},${level + 4},${level + 16})`)
    ctx.fillStyle = grad
    ctx.fillRect(x, y, 24, 17)
    ctx.fillStyle = '#b98e6699'
    ctx.fillRect(x, y + 8, 24, 1)
    ctx.fillRect(x + 12, y, 1, 17)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight('#e3efff', '#83a3d8', 1.30))
  const sun = new T.DirectionalLight('#fff1d7', 3.1)
  sun.position.set(-8, 10, -5)
  scene.add(sun)
  const bounce = new T.DirectionalLight('#83baff', .65)
  bounce.position.set(1, -3, 5)
  scene.add(bounce)
}

export function createWorksite() {
  const scene = new T.Scene()
  lighting(scene)
  const worksite = new T.Group()
  scene.add(worksite)
  const silver = metal('#bac1c5')
  const edge = metal('#7f929c', .37, .62)
  const black = metal('#26323c')
  const handrail = metal('#e6a832', .44, .21)
  const tether = metal('#e5cd9d', .84, .06)
  const foil = metal('#c9cdd0', .61, .22)
  foil.map = foilTexture()
  foil.bumpMap = foil.map
  foil.bumpScale = .035

  cylinder(worksite, 1.17, 5.6, [.30, -.34, -2.18], foil)
  for (const x of [-2.54, -2.37, -.98, .32, 1.68, 2.94]) {
    cylinder(worksite, 1.186, .056, [x, -.34, -2.18], edge)
    cylinder(worksite, 1.193, .022, [x + .038, -.34, -2.18], silver)
  }
  for (const x of [-2.38, 3.12]) {
    cylinder(worksite, 1.07, .11, [x, -.34, -2.18], silver)
    cylinder(worksite, .77, .14, [x * 1.035, -.34, -2.18], edge)
  }
  for (let row = 0; row < 5; row++) {
    const theta = .20 + row * .34
    const z = -2.18 + Math.cos(theta) * 1.20
    const y = -.34 + Math.sin(theta) * 1.20
    for (const x of [-2.02, -.66, .63, 1.93]) {
      const pad = cuboid(worksite, [.5, .115, .055], [x, y, z], row % 3 ? silver : edge)
      pad.rotation.x = -theta
      for (const dx of [-.20, .2]) {
        const bolt = new T.Mesh(new T.SphereGeometry(.022, 9, 6), black)
        bolt.position.set(x + dx, y + .008, z + .031)
        worksite.add(bolt)
      }
    }
  }

  // This handrail and hook belong to the same scene as the suit and both cameras.
  const grip: V = [-.27, 1.46, -.94]
  const railA: V = [-1.03, .85, -1.54]
  const railB: V = [.24, .85, -1.54]
  tube(worksite, [railA, [-1.00, 1.36, -1.14], [-.86, grip[1], grip[2]],
    [.04, grip[1], grip[2]], [.21, 1.36, -1.14], railB], .028, handrail)
  for (const position of [railA, railB]) {
    cuboid(worksite, [.20, .10, .32], [position[0], .66, -1.55], black)
    tube(worksite, [[position[0], .66, -1.56], position], .051, edge)
  }
  const hookPosition: V = [-.69, .64, -.99]
  const hook = new T.Mesh(new T.TorusGeometry(.087, .019, 10, 24), handrail)
  hook.position.set(...hookPosition)
  hook.rotation.z = -.35
  worksite.add(hook)
  const anchorPlate = cuboid(worksite, [.25, .11, .24], [-.69, .53, -1.17], black)
  anchorPlate.rotation.x = -.38
  const suitAnchor: V = [-.266, 1.13, .18]
  const clip = new T.Mesh(new T.TorusGeometry(.040, .013, 10, 20), edge)
  clip.position.set(...suitAnchor)
  clip.rotation.y = Math.PI / 2
  worksite.add(clip)
  tube(worksite, [suitAnchor, [-.44, .81, .08], [-.60, .64, -.26],
    [-.74, .58, -.59], hookPosition], .013, tether)

  const cells = metal('#d99e72', .42, .24)
  cells.map = solarCells()
  const array = new T.Group()
  array.position.set(-2.86, .27, -2.61)
  array.rotation.set(.68, .06, -.48)
  worksite.add(array)
  cylinder(array, .075, 5.78, [-2.53, 0, 0], edge)
  for (let i = 0; i < 4; i++) {
    const x = -.67 - i * 1.29
    cuboid(array, [1.23, .019, 2.0], [x, 0, .24], cells)
    for (const z of [-.79, 1.26]) cuboid(array, [1.26, .04, .033], [x, .007, z], edge)
    cuboid(array, [.037, .052, 2.07], [x - .623, .002, .23], edge)
  }

  const helmet = new T.PerspectiveCamera(49, 1, .10, 120)
  const exterior = new T.PerspectiveCamera(37, 1, .07, 120)
  helmet.position.set(.027, 1.91, -.218)
  helmet.lookAt(-.53, .70, -4.08)
  exterior.position.set(-5.68, 3.05, .61)
  exterior.lookAt(-.22, 1.22, -.48)

  function view(which: View, aspect: number) {
    const camera = which === 'helmet' ? helmet : exterior
    camera.aspect = aspect
    camera.fov = which === 'helmet' ? (aspect < 1 ? 64 : 49) : (aspect < 1 ? 57 : 37)
    camera.updateProjectionMatrix()
    return camera
  }

  function addStation(model: T.Group) {
    const structure = new T.Group()
    structure.add(model)
    model.rotation.set(.14, -.27, .29)
    structure.scale.setScalar(.40)
    structure.position.set(4.1, -.92, -7.90)
    worksite.add(structure)
  }

  function addSuit(model: T.Group) {
    model.updateMatrixWorld(true)
    const vertex = new T.Vector3()
    const inverse = new T.Matrix4()
    const blend = T.MathUtils.smoothstep
    model.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      if (object.material instanceof T.MeshPhysicalMaterial) object.material.transmission = 0

      // Repose the modeled glove and sleeve together in world space.
      const geometry = object.geometry.clone()
      const original = geometry.attributes.position
      const positions = new T.Float32BufferAttribute(new Float32Array(original.count * 3), 3)
      geometry.setAttribute('position', positions)
      inverse.copy(object.matrixWorld).invert()
      for (let index = 0; index < positions.count; index++) {
        vertex.fromBufferAttribute(original, index).applyMatrix4(object.matrixWorld)
        const reach = blend(-vertex.x, .145, .226) * blend(-vertex.z, -.04, .265)
          * blend(vertex.y, .90, 1.12) * (1 - blend(vertex.y, 1.44, 1.64))
        vertex.x += .026 * reach
        vertex.y += .216 * reach
        vertex.z -= .613 * reach
        vertex.applyMatrix4(inverse)
        positions.setXYZ(index, vertex.x, vertex.y, vertex.z)
      }
      positions.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      object.geometry.dispose()
      object.geometry = geometry
    })
    scene.add(model)
  }

  return { scene, view, addSuit, addStation }
}
