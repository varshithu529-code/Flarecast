import { between, clamp, fade, mix, range } from './timeline'

const W = 1200
const H = 675

// Circle fitted to the gold limb in the supplied 1200 × 675 image.
const CX = 881
const CY = 1365
const R = 1058

type SunPose = { x: number; y: number; radius: number; turn: number }

export const SOLAR_HANDOFF = .414

export function solarFrame(w: number, h: number, p: number, wide: SunPose, learn = false) {
  const t = learn ? range(p, .19, .83) * .245 : p
  const portrait = w < h
  const push = between(t, .016, .16) * (1 - .38 * between(t, .167, .244))

  const framing = portrait
    ? Math.min(h / H, w / 292)
    : Math.min(Math.max(w / W, h / H), h / 495)

  const zoom = Math.min(framing * (1 + .047 * push), portrait ? w / 292 : Infinity)
  const photoX = (portrait ? w / 2 - 566 * zoom : (w - W * zoom) / 2)
    - (portrait ? 3 : 8) * framing * push

  const gap = h - H * zoom
  const photoY = portrait
    ? Math.max(gap, gap * .38 - 7 * framing * push)
    : gap * .39 - 8 * framing * push

  const travel = learn ? 0 : between(p, .22, SOLAR_HANDOFF)
  const wideScale = wide.radius * h / R
  const scale = mix(zoom, wideScale, travel)
  const x = mix(photoX, wide.x * w - CX * wideScale, travel)
  const y = mix(photoY, wide.y * h - CY * wideScale, travel)

  return {
    t, x, y, scale,
    opacity: learn ? 1 : 1 - between(p, .24, SOLAR_HANDOFF),
    sun: {
      ...wide,
      turn: learn ? mix(0, .39, between(p, 0, .53)) : wide.turn,
      x: (x + CX * scale) / w,
      y: (y + CY * scale) / h,
      radius: R * scale / h,
    },
  }
}


const url = new URL('../../assets/cinema/solar-opening.png', import.meta.url).href

function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  return canvas.getContext('2d')!
}

type Plates = { art: HTMLCanvasElement; light: HTMLCanvasElement }
let loaded: Promise<Plates> | undefined

export function loadSolarPlate() {
  return loaded ??= new Promise<Plates>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      try {
        const art = surface()
        const light = surface()
        art.drawImage(image, 0, 0, W, H)

        const source = art.getImageData(0, 0, W, H)
        const glow = light.createImageData(W, H)

        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4
            const r = source.data[i]
            const g = source.data[i + 1]
            const b = source.data[i + 2]
            const intoDisk = R - Math.hypot(x - CX, y - CY)

            // Select the solar material. The existing stationary scene supplies the stars.
            const warm = between(r - b, 41, 135) * between(r, 70, 150)
            const disk = between(intoDisk, -5, 8)
            const rimLight = between(intoDisk, -32, -13) * between(r + g, 260, 420)
            const border = between(x, 0, 56)
              * (1 - between(x, W - 56, W))
              * between(y, 0, 22)
            const opacity = Math.max(warm, rimLight, disk) * border
            source.data[i + 3] = opacity * 255

            // Keep the dark gaps and footpoint cores from filling with light.
            const detail = between(.28 * r + .63 * g + .09 * b, 64, 208)
            glow.data[i] = 255
            glow.data[i + 1] = 241
            glow.data[i + 2] = 195
            glow.data[i + 3] = opacity * detail * 255
          }
        }

        art.putImageData(source, 0, 0)
        light.putImageData(glow, 0, 0)
        resolve({ art: art.canvas, light: light.canvas })
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = reject
    image.src = url
  })
}

export function makeSolarLight() {
  const mask = surface()

  // These paths define soft light masks over the source strands.
  const strands = [
    new Path2D(
      'M484 435 C472 392 462 331 462 295 C463 267 476 242 467 219 ' +
      'C451 191 433 162 439 125 C442 86 467 55 500 54 C543 51 575 86 585 133 ' +
      'C595 169 582 191 594 212 C610 234 650 265 666 303 C678 331 681 353 691 377',
    ),
    new Path2D(
      'M504 433 C491 390 480 333 482 296 C482 270 494 247 485 223 ' +
      'C467 188 453 165 455 130 C456 96 478 70 507 69 C542 68 562 96 572 136 ' +
      'C581 169 563 195 579 217 C599 242 634 265 651 303 C662 327 665 352 677 378',
    ),
    new Path2D(
      'M524 427 C512 382 502 341 503 304 C504 281 512 258 522 247 ' +
      'C528 240 535 242 547 250 C584 275 605 297 621 332 L649 381',
    ),
  ]
  const lengths = [665, 630, 285]
  const roots = [[498, 431], [670, 377]]

  function pool(x: number, y: number, radius: number, alpha: number, color: string) {
    const gradient = mask.createRadialGradient(x, y, 1, x, y, radius)
    gradient.addColorStop(0, `rgba(${color},${alpha})`)
    gradient.addColorStop(.40, `rgba(${color},${alpha * .45})`)
    gradient.addColorStop(1, `rgba(${color},0)`)
    mask.fillStyle = gradient
    mask.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  return (light: HTMLCanvasElement, t: number) => {
    const buildup = fade(t, .024, .093, .165, .245)
    const crest = fade(t, .111, .151, .158, .193)
    const amber = fade(t, .153, .183, .187, .261)
    mask.clearRect(0, 0, W, H)

    for (const [x, y] of roots) {
      pool(x, y - 8, 41, .29 * buildup + .34 * crest, '255,194,97')
      pool(x, y + 18, 84, .19 * crest + .08 * amber, '255,164,61')
    }
    pool(539, 210, 168, .075 * crest, '255,209,143')

    mask.lineCap = 'round'
    for (let i = 0; i < strands.length; i++) {
      const head = range(t, .048 + i * .011, .162 + i * .021)
      const strength = clamp(.29 * buildup + .40 * crest + .23 * amber)

      mask.filter = 'blur(3px)'
      mask.lineWidth = i === 2 ? 12 : 21
      mask.strokeStyle = `rgba(255,201,107,${strength * .66})`
      mask.setLineDash([125, 1600])
      mask.lineDashOffset = 125 - head * (lengths[i] + 92)
      mask.stroke(strands[i])

      mask.filter = 'blur(1.7px)'
      mask.lineWidth = i === 2 ? 7 : 11
      mask.setLineDash([])
      mask.strokeStyle = `rgba(255,242,203,${(.36 - i * .055) * crest + .17 * amber})`
      mask.stroke(strands[i])
    }

    mask.filter = 'none'
    mask.globalCompositeOperation = 'destination-in'
    mask.drawImage(light, 0, 0)
    mask.globalCompositeOperation = 'source-over'
    return mask.canvas
  }
}