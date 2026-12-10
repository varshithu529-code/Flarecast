import { useEffect, useState } from 'react'
import type { Observation, ScaleCode } from '../domain/today'
import { scaleNames } from '../domain/today'
import { formatIST, formatUTC } from '../domain/time'

type Preferences = { enabled: boolean; family: ScaleCode; minimum: number }
type Episode = { at: string; level: number } | null
type Settings = { preferences: Preferences; episode: Episode; seenAt: string }

const key = 'flarecast-alerts-v1'
const defaults: Settings = {
  preferences: { enabled: false, family: 'G', minimum: 3 },
  episode: null,
  seenAt: '',
}

function load(): Settings {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    const p = data?.preferences

    if (
      typeof p?.enabled === 'boolean' &&
      ['G', 'S', 'R'].includes(p.family) &&
      [1, 2, 3, 4, 5].includes(p.minimum) &&
      typeof data.seenAt === 'string'
    ) {
      const e = data.episode
      return {
        preferences: p,
        seenAt: data.seenAt,
        episode: typeof e?.at === 'string' && [1, 2, 3, 4, 5].includes(e.level) ? e : null,
      }
    }
  } catch {
    // Storage can be disabled by the browser.
  }
  return defaults
}

export function AlertPreferences({ current }: { current: Observation | undefined }) {
  const [settings, setSettings] = useState(load)
  const [persistent, setPersistent] = useState(true)
  const { preferences, episode } = settings
  const { enabled, family, minimum } = preferences
  const at = current?.reportedAt
  const level = current?.scales[family]?.level

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(settings))
    } catch {
      setPersistent(false)
    }
  }, [settings])

  useEffect(() => {
    if (!enabled || !at || level === undefined) return

    setSettings(previous => {
      if (previous.seenAt >= at) return previous
      return {
        ...previous,
        seenAt: at,
        episode: level < minimum ? null : previous.episode ?? { at, level },
      }
    })
  }, [enabled, at, level, minimum, family])

  function change(patch: Partial<Preferences>) {
    setSettings(previous => ({
      preferences: { ...previous.preferences, ...patch },
      episode: null,
      seenAt: '',
    }))
  }

  return (
    <div className="panel alert-settings">
      <details>
        <summary>In-app alert preferences</summary>
        <p>
          Alerts appear on Today when a fresh NOAA observation meets your threshold.
          One notice appears per continuous period at or above the threshold.
          Delivery is inside Flarecast while Today is open.
        </p>

        <div className="field-row">
          <label>
            <input
              type="checkbox"
              checked={enabled}
              onChange={e => change({ enabled: e.target.checked })}
            />
            Enable in-app alerts
          </label>

          <label>
            Scale family
            <select value={family} onChange={e => change({ family: e.target.value as ScaleCode })}>
              {(['G', 'S', 'R'] as const).map(code => (
                <option key={code} value={code}>{code} · {scaleNames[code]}</option>
              ))}
            </select>
          </label>

          <label>
            Minimum level
            <select value={minimum} onChange={e => change({ minimum: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{family}{value}</option>)}
            </select>
          </label>
        </div>

        <p><strong>Rule preview</strong> · Show a notice for a fresh observed {family}{minimum} or higher.</p>
        {!persistent && <p>Preferences are available for this visit. Browser storage is unavailable.</p>}
      </details>

      {enabled && episode && level !== undefined && level >= minimum && (
        <p role="status" className="feed-notice">
          NOAA observation met your threshold at {family}{episode.level}. First matching report{' '}
          <time dateTime={episode.at}>{formatIST(episode.at)}</time>
          {' · UTC source '}
          <details className="timestamp-source">
            <summary>Show source time</summary>
            <time dateTime={episode.at}>{formatUTC(episode.at)}</time>
          </details>.
        </p>
      )}
    </div>
  )
}