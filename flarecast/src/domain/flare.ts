export type FlareRecord = { className: string; end: string; peak: string | null }

export type FlareSelection = FlareRecord & {
  status: 'live' | 'cached' | 'sample'
  checkedAt: number
}

export const flareUrl = 'https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json'

const indiaDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })
const indiaClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true,
})

export function inIndia(value: string | number) {
  const instant = new Date(value)
  return { date: indiaDate.format(instant), time: indiaClock.format(instant) + ' IST' }
}

export function isUtc(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)
    && Number.isFinite(Date.parse(value))
}

export function newestCompletedFlare(data: unknown): FlareRecord | undefined {
  if (!Array.isArray(data)) return
  let newest: FlareRecord | undefined
  for (const row of data) {
    if (!isUtc(row?.end_time) || typeof row?.max_class !== 'string' || !/^[ABCMX]\d+(?:\.\d+)?$/.test(row.max_class)) continue
    if (newest && Date.parse(newest.end) >= Date.parse(row.end_time)) continue
    newest = {
      className: row.max_class,
      end: row.end_time,
      peak: isUtc(row.max_time) && Date.parse(row.max_time) <= Date.parse(row.end_time) ? row.max_time : null,
    }
  }
  return newest
}
