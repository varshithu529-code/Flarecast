import type { Bulletin, Observation, Scale } from '../../domain/today'

const base = 'https://services.swpc.noaa.gov/products/'

export const scalesUrl = base + 'noaa-scales.json'
export const alertsUrl = base + 'alerts.json'
export const scalesGuideUrl = 'https://www.swpc.noaa.gov/noaa-scales-explanation'
export const alertsSourceUrl = 'https://www.spaceweather.gov/products/alerts-watches-and-warnings'

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

function asUtc(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?$/.test(value)) return null

  const iso = value.replace(' ', 'T').replace(/Z?$/, 'Z')
  return Number.isFinite(Date.parse(iso)) ? iso : null
}

function parseScale(value: unknown): Scale {
  const row = object(value)
  const level = row?.Scale

  if (typeof level !== 'string' && typeof level !== 'number') return null
  if (!/^[0-5]$/.test(String(level))) return null

  return {
    level: Number(level),
    severity: typeof row?.Text === 'string' ? row.Text : null,
  }
}

export function parseObservation(data: unknown): Observation {
  const current = object(object(data)?.['0'])
  const at = asUtc(`${current?.DateStamp} ${current?.TimeStamp}`)

  if (!current || !at) throw new Error('NOAA scales response has no timestamped observation')

  return {
    reportedAt: at,
    scales: {
      G: parseScale(current.G),
      S: parseScale(current.S),
      R: parseScale(current.R),
    },
  }
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function endTime(message: string): string | null {
  const fields = message.match(
    /^(?:Valid To|Now Valid Until):\s+(\d{4}) ([A-Za-z]{3}) (\d{2}) (\d{2})(\d{2}) UTC\s*$/m,
  )
  if (!fields) return null

  const [, year, month, day, hour, minute] = fields
  const monthNumber = months.indexOf(month) + 1
  if (!monthNumber) return null

  return asUtc(`${year}-${String(monthNumber).padStart(2, '0')}-${day}T${hour}:${minute}:00Z`)
}

export function parseBulletins(data: unknown): Bulletin[] {
  if (!Array.isArray(data)) throw new Error('NOAA bulletins response is not a list')

  const byId = new Map<string, Bulletin>()

  for (const value of data) {
    const row = object(value)
    const issuedAt = asUtc(row?.issue_datetime)

    if (!issuedAt || typeof row?.message !== 'string' || !row.message.trim()) continue

    const message = row.message.replace(/\r\n?/g, '\n').trim()
    const code = message.match(/^Space Weather Message Code:[ \t]*([^\n]+)/m)?.[1].trim()
    const serial = message.match(/^Serial Number:[ \t]*([^\n]+)/m)?.[1].trim()
    const title = message.match(
      /^(?:(?:[A-Z]+ )*(?:ALERT|WATCH|WARNING|SUMMARY|CANCEL(?:LATION)?)):.*$/m,
    )?.[0].trim()

    const bulletin = {
      id: `${code ?? row.product_id ?? 'noaa'}-${serial ?? issuedAt}`,
      issuedAt,
      title: title ?? code ?? 'NOAA space weather bulletin',
      message,
      validUntil: endTime(message),
    }

    const previous = byId.get(bulletin.id)
    if (!previous || Date.parse(issuedAt) > Date.parse(previous.issuedAt)) {
      byId.set(bulletin.id, bulletin)
    }
  }

  if (data.length && !byId.size) throw new Error('NOAA bulletins response has no usable records')

  return [...byId.values()].sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt))
}

export async function fetchNoaa(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, credentials: 'omit', cache: 'no-cache' })
  if (!response.ok) throw new Error(`NOAA returned HTTP ${response.status}`)
  return response.json()
}