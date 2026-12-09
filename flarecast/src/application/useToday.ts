import { useEffect, useState } from 'react'
import {
  alertsUrl,
  fetchNoaa,
  parseBulletins,
  parseObservation,
  scalesUrl,
} from '../data/noaa/feeds'
import snapshot from '../data/noaa/snapshot.json'

type Saved<T> = {
  data: T
  savedAt: number
}

type Feed<T> =
  | { state: 'loading' }
  | { state: 'live'; saved: Saved<T>; checkedAt: number }
  | {
      state: 'fallback'
      saved: Saved<T>
      checkedAt: number
      reason: 'failed' | 'stale'
    }

function useFeed<T>(
  url: string,
  parse: (value: unknown) => T,
  baseline: Saved<T>,
  isStale?: (data: T) => boolean,
) {
  const [feed, setFeed] = useState<Feed<T>>({ state: 'loading' })
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const lifetime = new AbortController()
    let busy = false

    async function refresh() {
      if (busy) return
      busy = true

      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(7_000)])
        const data = parse(await fetchNoaa(url, signal))
        if (lifetime.signal.aborted) return

        const checkedAt = Date.now()
        const saved = { data, savedAt: checkedAt }

        setFeed(isStale?.(data)
          ? { state: 'fallback', saved, checkedAt, reason: 'stale' }
          : { state: 'live', saved, checkedAt })
      } catch {
        if (lifetime.signal.aborted) return

        const checkedAt = Date.now()
        setFeed(previous => ({
          state: 'fallback',
          saved: 'saved' in previous ? previous.saved : baseline,
          checkedAt,
          reason: 'failed',
        }))
      } finally {
        busy = false
      }
    }

    void refresh()
    const interval = window.setInterval(refresh, 60_000)

    return () => {
      lifetime.abort()
      window.clearInterval(interval)
    }
  }, [url, parse, baseline, isStale, refreshKey])

  return [feed, () => setRefreshKey(value => value + 1)] as const
}

const capturedAt = Date.parse(snapshot.capturedAt)
const savedScales = { data: parseObservation(snapshot.scales), savedAt: capturedAt }
const savedAlerts = { data: parseBulletins(snapshot.alerts), savedAt: capturedAt }

const observationStale = ({ reportedAt }: { reportedAt: string }) =>
  Date.now() - Date.parse(reportedAt) > 30 * 60_000

export function useToday() {
  const [observation, refreshObservation] = useFeed(
    scalesUrl,
    parseObservation,
    savedScales,
    observationStale,
  )
  const [bulletins, refreshBulletins] = useFeed(alertsUrl, parseBulletins, savedAlerts)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(interval)
  }, [])

  return {
    observation,
    bulletins,
    now,
    refresh() {
      setNow(Date.now())
      refreshObservation()
      refreshBulletins()
    },
  }
}