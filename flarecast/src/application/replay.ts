import { forecastStatus, recordsPublishedBy } from '../domain/replay.ts'
import type { Alert, Extension, Record, UtcMinute, Warning } from '../domain/replay.ts'

export function getReplaySnapshot(records: readonly Record[], at: UtcMinute) {
  const published = recordsPublishedBy(records, at)
  const pastWarnings = published.filter((record): record is Warning => record.type === 'warning')
  const extensions = published.filter((record): record is Extension => record.type === 'extension')
  const observations = published.filter((record): record is Alert => record.type === 'alert')

  const warnings = pastWarnings.map(original => {
    const latest = extensions.findLast(extension => extension.extendsWarningId === original.id)
    const effective = latest ?? original

    return {
      original,
      effective,
      originalStatus: forecastStatus(original.validity, at),
      status: forecastStatus(effective.validity, at),
    }
  })

  return { at, published, warnings, observations }
}

export type ReplaySnapshot = ReturnType<typeof getReplaySnapshot>
