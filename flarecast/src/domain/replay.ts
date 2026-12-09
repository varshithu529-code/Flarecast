/** UTC timestamps at the minute precision of this source. */
export type UtcMinute = `${number}-${number}-${number}T${number}:${number}Z`

type Validity = Readonly<{ from: UtcMinute; to: UtcMinute }>

type Bulletin = Readonly<{
  id: string
  publishedAt: UtcMinute
  source: {
    excerpt: string
    links: readonly { label: string; url: string }[]
  }
}>

type Forecast = {
  validity: Validity
  predictedScale: string
  observedAt: null
  observedScale: null
}

export type Warning = Bulletin & Forecast & { type: 'warning' }
export type Extension = Bulletin & Forecast & {
  type: 'extension'
  extendsWarningId: string
}
export type Alert = Bulletin & {
  type: 'alert'
  validity: null
  observedAt: UtcMinute
  observedScale: string
}

export type Record = Warning | Extension | Alert
export type ForecastStatus = 'upcoming' | 'in-effect' | 'ended'

export function forecastStatus(window: Validity, at: UtcMinute): ForecastStatus {
  if (at < window.from) return 'upcoming'
  // Replay operates in whole minutes and includes the published end minute.
  return at > window.to ? 'ended' : 'in-effect'
}

export function recordsPublishedBy(records: readonly Record[], at: UtcMinute) {
  return records
    .filter(record => record.publishedAt <= at)
    .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt))
}
