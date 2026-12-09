import { useEffect, useState } from 'react'
import { fetchNoaa } from '../data/noaa/feeds'

const host = 'https://services.swpc.noaa.gov'
const imageIndex = host + '/products/animations/suvi-primary-195.json'
const flareUrl = host + '/json/goes/primary/xray-flares-latest.json'
const utc = (value: string) => value.replace('T', ' ').replace('Z', ' UTC')

const iso = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
  Number.isFinite(Date.parse(value))

type ImageFrame = { url: string; start: string; end: string; satellite: string }
type Flare = { className: string; end: string; peak: string | null }

function newestFrame(value: unknown): ImageFrame | undefined {
  if (!Array.isArray(value)) return

  const frames = value.flatMap(row => {
    const path = row?.url
    if (typeof path !== 'string') return []

    const match = path.match(
      /^\/images\/animations\/suvi\/primary\/195\/or_suvi-l2-ci195_g(\d+)_s(\d{8}T\d{6}Z)_e(\d{8}T\d{6}Z)_v[\d-]+\.png$/,
    )
    if (!match) return []

    const [, satellite, first, last] = match
    const expand = (s: string) => s.replace(
      /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,
      '$1-$2-$3T$4:$5:$6Z',
    )
    const start = expand(first)
    const end = expand(last)
    if (!iso(start) || !iso(end) || start >= end) return []

    return [{ url: host + path, start, end, satellite }]
  })

  return frames.sort((a, b) => b.end.localeCompare(a.end))[0]
}

export function FlareBadge() {
  const [flare, setFlare] = useState<Flare>()

  useEffect(() => {
    const lifetime = new AbortController()

    async function load() {
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(7_000)])
        const data = await fetchNoaa(flareUrl, signal)
        if (lifetime.signal.aborted) return

        const row = Array.isArray(data) ? data[0] : undefined
        // A current flux reading alone does not establish an ongoing flare.
        setFlare(
          iso(row?.end_time) &&
          typeof row?.max_class === 'string' &&
          /^[ABCMX]\d+(?:\.\d+)?$/.test(row.max_class)
            ? {
                className: row.max_class,
                end: row.end_time,
                peak: iso(row.max_time) && row.max_time <= row.end_time ? row.max_time : null,
              }
            : undefined,
        )
      } catch {
        if (!lifetime.signal.aborted) setFlare(undefined)
      }
    }

    void load()
    const interval = window.setInterval(() => {
      if (!document.hidden) void load()
    }, 60_000)

    return () => {
      lifetime.abort()
      window.clearInterval(interval)
    }
  }, [])

  if (!flare) return null

  return (
    <div className="flare-report">
      <a
        className="flare-class"
        href={flareUrl}
        aria-label={`NOAA GOES X-ray flare class ${flare.className}`}
      >
        {flare.className}
      </a>
      <div>
        <strong>Latest reported flare</strong>
        <span>
          {flare.peak
            ? <>Peak <time dateTime={flare.peak}>{utc(flare.peak)}</time></>
            : <>Ended <time dateTime={flare.end}>{utc(flare.end)}</time></>}
        </span>
      </div>
    </div>
  )
}

export function SolarObservation() {
  const [open, setOpen] = useState(false)
  const [frame, setFrame] = useState<ImageFrame>()
  const [state, setState] = useState<'loading' | 'image' | 'failed'>('loading')

  useEffect(() => {
    if (!open) return

    const request = new AbortController()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(7_000)])

    void fetchNoaa(imageIndex, signal)
      .then(newestFrame)
      .then(result => {
        if (request.signal.aborted) return
        setFrame(result)
        setState(result ? 'image' : 'failed')
      })
      .catch(() => {
        if (!request.signal.aborted) setState('failed')
      })

    return () => request.abort()
  }, [open])

  return (
    <div className="solar-observation">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="solar-frame"
        onClick={() => {
          if (!open) {
            setFrame(undefined)
            setState('loading')
          }
          setOpen(!open)
        }}
      >
        View solar observation
      </button>

      <div id="solar-frame" className="solar-frame" hidden={!open}>
        {open && state === 'loading' && <p role="status">Looking up NOAA’s timestamped solar image…</p>}
        {open && state === 'failed' && (
          <p role="status">
            NOAA solar image unavailable. <a href={imageIndex}>NOAA image listing</a>
          </p>
        )}
        {open && state === 'image' && frame && (
          <figure>
            <img
              src={frame.url}
              alt="NOAA extreme-ultraviolet observation of the solar corona"
              decoding="async"
              onError={() => setState('failed')}
            />
            <figcaption>
              NOAA SWPC · GOES-{frame.satellite} SUVI · 195 Å<br />
              Observed <time dateTime={frame.start}>{utc(frame.start)}</time> to{' '}
              <time dateTime={frame.end}>{utc(frame.end)}</time><br />
              <a href={frame.url}>Original NOAA image</a>
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  )
}