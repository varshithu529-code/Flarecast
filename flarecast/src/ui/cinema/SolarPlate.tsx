import { useLayoutEffect, useRef, useState } from 'react'
import { loadSolarPlate, makeSolarLight } from './solarPlateArt'
import type { solarFrame } from './solarPlateArt'
import { between, fade } from './timeline'

export function SolarPlate({ width, height, frame }: {
  width: number
  height: number
  frame: ReturnType<typeof solarFrame>
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const glow = useRef<ReturnType<typeof makeSolarLight> | null>(null)
  const [plates, setPlates] = useState<Awaited<ReturnType<typeof loadSolarPlate>>>()

  useLayoutEffect(() => {
    let active = true
    void loadSolarPlate().then(data => {
      if (!active) return
      glow.current = makeSolarLight()
      setPlates(data)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx || !plates || !glow.current) return

    const crest = fade(frame.t, .107, .151, .158, .212)
    ctx.resetTransform()
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.setTransform(
      dpr * frame.scale, 0, 0, dpr * frame.scale,
      dpr * frame.x, dpr * frame.y,
    )
    ctx.filter = `brightness(${.86 + .065 * crest})`
    ctx.drawImage(plates.art, 0, 0)
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'screen'
    ctx.drawImage(glow.current(plates.light, frame.t), 0, 0)

    if (frame.opacity < 1) {
      // Soften the crop edges as the underlying globe takes over.
      const feather = 1 - between(frame.opacity, .32, 1)
      const edge = `rgba(0,0,0,${1 - feather})`

      const radial = ctx.createRadialGradient(558, 302, 169, 558, 302, 512)
      radial.addColorStop(0, '#000')
      radial.addColorStop(1, edge)

      const bottom = ctx.createLinearGradient(0, 675 - Math.max(1, 248 * feather), 0, 675)
      bottom.addColorStop(0, '#000')
      bottom.addColorStop(1, 'transparent')

      ctx.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = radial
      ctx.fillRect(0, 0, 1200, 675)
      ctx.fillStyle = bottom
      ctx.fillRect(0, 0, 1200, 675)
    }

    ctx.globalCompositeOperation = 'source-over'
  }, [dpr, frame, plates])

  return (
    <canvas
      ref={ref}
      className="cin-solar-plate"
      width={Math.round(width * dpr)}
      height={Math.round(height * dpr)}
      style={{ opacity: frame.opacity }}
      aria-hidden="true"
    />
  )
}