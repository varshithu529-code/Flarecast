import { useEffect, useRef } from 'react'

export const earth = new URL('../assets/blue-marble.jpg', import.meta.url).href
export const sun = new URL('../assets/sdo-aia-171.jpg', import.meta.url).href

export function ObservatorySky() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scene = ref.current
    if (!scene) return
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference) and (pointer: fine)')
    let frame = 0

    function reset() {
      cancelAnimationFrame(frame)
      scene?.style.removeProperty('--pan-x')
      scene?.style.removeProperty('--pan-y')
    }

    function move(event: PointerEvent) {
      if (!scene || document.hidden || !motion.matches || event.pointerType !== 'mouse') return
      const x = event.clientX / window.innerWidth - .5
      const y = event.clientY / window.innerHeight - .5

      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        scene.style.setProperty('--pan-x', String(x))
        scene.style.setProperty('--pan-y', String(y))
      })
    }

    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    document.addEventListener('visibilitychange', reset)
    motion.addEventListener('change', reset)

    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', reset)
      document.removeEventListener('visibilitychange', reset)
      motion.removeEventListener('change', reset)
      reset()
    }
  }, [])

  return (
    <div className="observatory-sky" ref={ref} aria-hidden="true">
      <div className="orbit-stars" />
      <img className="orbit-sun" src={sun} alt="" decoding="async" />
      <div className="orbit-earth">
        <img src={earth} alt="" decoding="async" />
      </div>
      <div className="orbit-shade" />
    </div>
  )
}

export function OrbitCredits() {
  return (
    <details className="orbit-credits">
      <summary>Image credits</summary>
      <p>Historical image composite. Positions, scale, and lighting are illustrative.</p>
      <ul>
        <li>
          Earth: Apollo 17 frame AS17-148-22727, NASA Johnson Space Center.
          The photograph is cropped and shaded. The blue limb is added.
        </li>
        <li>
          Sun: Solar Dynamics Observatory AIA 171 Å, NASA/GSFC Scientific Visualization
          Studio and the SDO science team. The image maps extreme ultraviolet
          intensity to visible false color.
        </li>
      </ul>
      <a href="https://science.nasa.gov/resource/the-blue-marble/">NASA Earth photograph</a>{' · '}
      <a href="https://svs.gsfc.nasa.gov/4963/">NASA solar archive</a>
    </details>
  )
}