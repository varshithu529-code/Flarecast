import { useEffect, useState } from 'react'
import { fetchNoaa } from '../data/noaa/feeds'
import { inIndia, isUtc } from '../domain/flare'

const url = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'
const cacheKey = 'flarecast:replay:kp:v1'
const hours = (n: number) => n * 3_600_000
const cadence = hours(3)

type Point = { at: number; kp: number | null }
type Series = { points: Point[]; retrievedAt: number }
type Result =
  | { status: 'loading' }
  | { status: 'live' | 'cached'; series: Series; checkedAt: number }
  | { status: 'unavailable'; checkedAt: number }

export function replayTime(value: number | string) {
  const { date, time } = inIndia(value)
  return `${date}, ${time}`
}

function newestWindow(raw: unknown, retrievedAt: number): Series | undefined {
  if (!Array.isArray(raw)) return

  const byTime = new Map<number, number>()

  for (const row of raw) {
    const tag = row?.time_tag
    if (typeof tag !== 'string') continue

    // NOAA's time_tag is UTC and can arrive without a trailing Z.
    const utc = tag.endsWith('Z') ? tag : tag + 'Z'
    if (!isUtc(utc)) continue

    const at = Date.parse(utc)
    const kp = row?.Kp
    if (
      at > retrievedAt || at % cadence !== 0 ||
      typeof kp !== 'number' || !Number.isFinite(kp) || kp < 0 || kp > 9
    ) continue

    byTime.set(at, kp)
  }

  const times = [...byTime.keys()].sort((a, b) => a - b)
  const last = times.at(-1)
  if (last === undefined || retrievedAt - last > hours(6)) return

  const covered = times.filter(at => at >= last - hours(24))
  if (covered.length < 2) return

  const points: Point[] = []
  for (let at = covered[0]; at <= last; at += cadence) {
    points.push({ at, kp: byTime.get(at) ?? null })
  }

  return { points, retrievedAt }
}

function loadCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) ?? 'null')
    if (!saved || !Number.isFinite(saved.retrievedAt) || saved.retrievedAt > Date.now()) return
    return newestWindow(saved.raw, saved.retrievedAt)
  } catch {
    return undefined
  }
}

export function useRecentStormReplay() {
  const [result, setResult] = useState<Result>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)])
        const raw = await fetchNoaa(url, signal)
        if (controller.signal.aborted) return

        const retrievedAt = Date.now()
        const series = newestWindow(raw, retrievedAt)
        if (!series) throw new Error('No usable current Kp window')

        try {
          localStorage.setItem(cacheKey, JSON.stringify({ raw, retrievedAt }))
        } catch {
          // Storage may be unavailable in a private or local preview.
        }

        setResult({ status: 'live', series, checkedAt: retrievedAt })
      } catch {
        if (controller.signal.aborted) return

        const checkedAt = Date.now()
        const series = loadCache()
        setResult(series
          ? { status: 'cached', series, checkedAt }
          : { status: 'unavailable', checkedAt })
      }
    }

    void load()
    return () => controller.abort()
  }, [attempt])

  return {
    result,
    retry: () => {
      setResult({ status: 'loading' })
      setAttempt(n => n + 1)
    },
  }
}

function KpChart({ points, index }: { points: Point[]; index: number }) {
  const start = points[0].at
  const span = points.at(-1)!.at - start
  const x = (at: number) => 36 + (at - start) / span * 306
  const y = (kp: number) => 146 - kp / 9 * 122

  return (
    <svg
      viewBox="0 0 356 162"
      width="100%"
      style={{ display: 'block', maxWidth: 690 }}
      role="img"
      aria-label="Three-hour planetary Kp. Breaks indicate missing readings."
    >
      <title>Estimated planetary Kp from NOAA SWPC</title>
      {[0, 3, 5, 9].map(kp => (
        <g key={kp}>
          <text x="16" y={y(kp) + 4} textAnchor="end" fill="currentColor" fontSize="10">
            {kp}
          </text>
          <path
            d={`M36 ${y(kp)}H342`}
            fill="none"
            stroke="currentColor"
            opacity={kp === 5 ? .5 : .18}
            strokeDasharray={kp === 5 ? '4 4' : undefined}
          />
        </g>
      ))}
      <path d={`M${x(points[index].at)} 16V150`} stroke="#ffce77" strokeWidth="2" />
      {points.map(({ at, kp }, i) => {
        if (kp === null) return null
        const previous = points[i - 1]

        return (
          <g key={at}>
            {previous && previous.kp !== null && (
              <line
                x1={x(previous.at)}
                y1={y(previous.kp)}
                x2={x(at)}
                y2={y(kp)}
                stroke="#88cbff"
              />
            )}
            <circle
              cx={x(at)}
              cy={y(kp)}
              r={i === index ? 4.8 : 3}
              fill={i === index ? '#ffce77' : '#88cbff'}
            />
          </g>
        )
      })}
    </svg>
  )
}

export function RecentStormReplay({ series }: { series: Series }) {
  const { points } = series
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = points.length - 1
  const current = points[index]
  const utc = new Date(current.at).toISOString()

  useEffect(() => {
    if (!playing || index === last) return

    const timer = window.setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === last) setPlaying(false)
    }, 1050)

    return () => window.clearTimeout(timer)
  }, [playing, index, last])

  function seek(target: number) {
    setPlaying(false)
    setIndex(target)
  }

  return (
    <section className="panel story-panel" aria-labelledby="recent-kp">
      <h2 id="recent-kp">Estimated planetary Kp</h2>
      <p>{replayTime(points[0].at)} – {replayTime(points[last].at)}</p>
      <p>Three-hour intervals. The dashed line marks Kp 5, NOAA’s minor-storm threshold.</p>
      <KpChart points={points} index={index} />

      <p className="publication-context">
        Observation time · <time dateTime={utc}>{replayTime(current.at)}</time>
      </p>
      <p>
        <strong>{current.kp === null ? 'Kp unavailable' : `Kp ${current.kp.toFixed(2)}`}</strong>
        {' · '}
        {current.kp === null ? 'No NOAA reading for this interval.'
          : current.kp < 5 ? 'Below the minor-storm threshold'
          : 'At or above the minor-storm threshold'}
      </p>

      <div className="field-row">
        <button type="button" disabled={index === 0} onClick={() => seek(index - 1)}>
          Previous update
        </button>
        <button type="button" onClick={() => {
          if (playing) setPlaying(false)
          else {
            if (index === last) setIndex(0)
            setPlaying(true)
          }
        }}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" disabled={index === last} onClick={() => seek(index + 1)}>
          Next update
        </button>
      </div>

      <p>
        <label>
          Replay checkpoint{' '}
          <input
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-valuetext={replayTime(current.at)}
            onChange={e => seek(e.currentTarget.valueAsNumber)}
          />
        </label>
      </p>

      <details className="source">
        <summary>NOAA source and UTC</summary>
        <p>
          Observation window · {new Date(points[0].at).toISOString()}
          {' – '}{new Date(points[last].at).toISOString()}
        </p>
        <p>Selected interval · <time dateTime={utc}>{utc}</time></p>
        <p>
          <a href={url}>NOAA SWPC planetary K-index JSON</a>
          {' · '}
          <a href="https://www.swpc.noaa.gov/products/planetary-k-index">Product guide</a>
        </p>
      </details>
    </section>
  )
}