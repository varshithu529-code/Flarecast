import { useEffect, useState } from 'react'
import { fetchNoaa } from '../data/noaa/feeds'
import { flareUrl, newestCompletedFlare } from '../domain/flare'
import type { FlareRecord, FlareSelection } from '../domain/flare'

const cacheKey = 'flarecast:last-completed-flare:v1'
// Archived NOAA event shown as a sample when no local observation is available.
const sample: FlareRecord = { className: 'C1.6', peak: '2026-12-09T05:27:00Z', end: '2026-12-09T05:34:00Z' }

function readCache() {
  try { return newestCompletedFlare(JSON.parse(localStorage.getItem(cacheKey) ?? 'null')) }
  catch { return undefined }
}

function saveCache(flare: FlareRecord) {
  try {
    localStorage.setItem(cacheKey, JSON.stringify([
      { max_class: flare.className, end_time: flare.end, max_time: flare.peak },
    ]))
  } catch { /* Private browsing and file previews can disable persistent storage. */ }
}

export function useFlare(refreshKey: number) {
  const [record, setRecord] = useState<FlareSelection>()

  useEffect(() => {
    const lifetime = new AbortController()
    let cached = readCache()
    let busy = false

    async function refresh() {
      if (busy) return
      busy = true
      let latest: FlareRecord | undefined
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(7_000)])
        latest = newestCompletedFlare(await fetchNoaa(flareUrl, signal))
      } catch { /* The badge identifies which fallback it is showing. */ }
      finally { busy = false }
      if (lifetime.signal.aborted) return
      const checkedAt = Date.now()
      if (latest) {
        cached = latest
        saveCache(latest)
        setRecord({ ...latest, status: 'live', checkedAt })
      } else {
        setRecord(cached ? { ...cached, status: 'cached', checkedAt } : { ...sample, status: 'sample', checkedAt })
      }
    }

    void refresh()
    const interval = window.setInterval(() => { if (!document.hidden) void refresh() }, 60_000)
    return () => { lifetime.abort(); window.clearInterval(interval) }
  }, [refreshKey])

  return record
}
