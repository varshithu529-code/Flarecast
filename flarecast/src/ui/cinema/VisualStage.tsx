import { useLayoutEffect, useRef, useState } from 'react'
import { earth, sun } from '../ObservatorySky'
import { orbitPose, todayPoses } from './planetArt'
import type { PlanetPose } from './planetArt'
import { createVisual, shotName } from './webgl'
import type { Shot } from './webgl'
import { SolarPlate } from './SolarPlate.tsx'
import { loadSolarPlate, solarFrame, SOLAR_HANDOFF } from './solarPlateArt'

const fallbackExterior = new URL('../../assets/cinema/orbit-exterior.webp', import.meta.url).href
const fallbackHelmet = new URL('../../assets/cinema/orbit-helmet.webp', import.meta.url).href
const portraitExterior = new URL('../../assets/cinema/orbit-exterior-portrait.webp', import.meta.url).href
const portraitHelmet = new URL('../../assets/cinema/orbit-helmet-portrait.webp', import.meta.url).href
const fallbackSatellite = new URL('../../assets/cinema/goes-view.webp', import.meta.url).href

function disc(pose: PlanetPose, src: string, isEarth = false) {
  return (
    <div
      className={`cin-disc ${isEarth ? 'cin-disc-earth' : 'cin-disc-sun'}`}
      style={{
        left: `${pose.x * 100}%`,
        top: `${pose.y * 100}%`,
        width: `${pose.radius * 200}dvh`,
        backgroundImage: `url("${src}")`,
      }}
    />
  )
}

function Fallback({ shot, portrait, solar }: {
  shot: Shot
  portrait: boolean
  solar?: PlanetPose
}) {
  const cut = shotName(shot)

  if (cut === 'orbit') {
    return (
      <div className="cin-still-orbit">
        {disc(orbitPose, earth, true)}
        <picture>
          <source
            media="(orientation: portrait)"
            srcSet={shot.view === 'helmet' ? portraitHelmet : portraitExterior}
          />
          <img src={shot.view === 'helmet' ? fallbackHelmet : fallbackExterior} alt="" />
        </picture>
      </div>
    )
  }

  if (cut === 'transit') {
    return <>
      {disc({ x: .21, y: .40, radius: portrait ? .096 : .118, turn: 0 }, sun)}
      {disc({ x: .80, y: .40, radius: portrait ? .066 : .084, turn: 0 }, earth, true)}
      {shot.progress > .57 && <img className="cin-still-satellite" src={fallbackSatellite} alt="" />}
    </>
  }

  const poses = todayPoses(
    cut === 'solar' ? Math.min(.19, shot.progress * .20) : shot.progress,
    portrait,
  )
  const showSun = cut === 'solar' || shot.progress < .63
  const showEarth = cut === 'journey' && shot.progress > .38

  return <>
    {showSun && disc(solar ?? poses.sun, sun)}
    {showEarth && disc(poses.earth, earth, true)}
  </>
}

export function VisualStage({ mode, progress, chapter = 0, view = 'helmet' }: {
  mode: Shot['mode']
  progress: number
  chapter?: number
  view?: Shot['view']
}) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createVisual> | null>(null)
  const [layer, setLayer] = useState<'loading' | 'webgl' | 'still'>('loading')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const portrait = size.width < size.height

  useLayoutEffect(() => {
    const element = host.current!
    let alive = true
    void loadSolarPlate().catch(() => {})

    try {
      engine.current = createVisual(
        canvas.current!, mode,
        () => { if (alive) setLayer('webgl') },
        () => { if (alive) setLayer('still') },
      )
    } catch {
      setLayer('still')
    }

    function resize() {
      const { width, height } = element.getBoundingClientRect()
      setSize({ width, height })
      engine.current?.resize(width, height)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)

    return () => {
      alive = false
      observer.disconnect()
      engine.current?.dispose()
      engine.current = null
    }
  }, [mode])

  const shot = { mode, progress, chapter, view }
  useLayoutEffect(() => {
    engine.current?.frame({ mode, progress, chapter, view })
  }, [mode, progress, chapter, view])

  const cut = shotName(shot)
  const showPlate = cut === 'solar' || (mode === 'today' && progress < SOLAR_HANDOFF)
  const plate = size.width > 0 && size.height > 0 && showPlate
    ? solarFrame(size.width, size.height, progress, todayPoses(progress, portrait).sun, cut === 'solar')
    : undefined

  return (
    <div className="cin-visual" ref={host} aria-hidden="true" data-renderer={layer} data-shot={cut}>
      <div className="cin-stars" />
      {layer !== 'webgl' && <Fallback shot={shot} portrait={portrait} solar={plate?.sun} />}
      <canvas className={layer === 'webgl' ? 'cin-paint' : 'cin-paint cin-paint-hidden'} ref={canvas} />
      {plate && <SolarPlate {...size} frame={plate} />}
    </div>
  )
}