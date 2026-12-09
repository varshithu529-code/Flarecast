export const scaleNames = {
  G: 'Geomagnetic storms',
  S: 'Solar radiation storms',
  R: 'Radio blackouts',
} as const

export type ScaleCode = keyof typeof scaleNames
export type Scale = { level: number; severity: string | null } | null

export type Observation = {
  reportedAt: string
  scales: Record<ScaleCode, Scale>
}

export type Bulletin = {
  id: string
  issuedAt: string
  title: string
  message: string
  validUntil: string | null
}

export const topics = {
  gps: 'GPS',
  radio: 'HF radio',
  satellites: 'Satellites',
  power: 'Power',
} as const

export type Topic = keyof typeof topics

const topicWording: Record<Topic, RegExp> = {
  gps: /\b(?:GPS|GNSS|satellite navigation|global positioning system)\b/i,
  radio: /\b(?:HF|high[ -]frequency radio)\b/i,
  satellites: /\b(?:spacecraft|satellite (?:operations?|communications?|systems?|electronics|drag)|satellites|low earth orbit)\b/i,
  power: /\b(?:power grids?|power systems?|power transmission|electrical grids?|voltage control|transformers?)\b/i,
}

export function bulletinImpacts(bulletin: Bulletin, topic: Topic): string[] {
  const section = bulletin.message.match(/^Potential Impacts:[^\n]*\n?([\s\S]*)/im)
  if (!section) return []

  return section[0]
    .replace(/^Potential Impacts:[ \t]*/i, '')
    .trim()
    .split(/\n\s*\n|\n(?=[A-Za-z][A-Za-z /&-]+ \s*[-–]\s)/)
    .map(line => line.trim())
    .filter(line => topicWording[topic].test(line))
}

export function observationSummary(observation: Observation) {
  const scales = Object.values(observation.scales)
  if (scales.some(scale => scale && scale.level > 0)) return 'Activity on NOAA scales'
  if (scales.every(scale => scale?.level === 0)) return 'Quiet on NOAA scales'
  if (scales.every(scale => scale === null)) return 'Observation unavailable'
  return 'Partial scale data'
}