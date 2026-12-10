import { useState } from 'react'
import type { MouseEvent } from 'react'
import { useToday } from '../application/useToday'
import { useFlare } from '../application/useFlare'
import { inIndia } from '../domain/flare'
import type { FlareSelection } from '../domain/flare'
import { TodayReplay } from './cinema/TodayReplay'
import { alertsSourceUrl, scalesGuideUrl, scalesUrl } from '../data/noaa/feeds'
import { bulletinImpacts, scaleNames } from '../domain/today'
import type { Observation, ScaleCode, Topic } from '../domain/today'
import { AlertPreferences } from './AlertPreferences'
import { OrbitCredits } from './ObservatorySky'
import { SolarObservation } from './SolarObservation'

const labels: Record<Topic, string> = {
  gps: 'GPS & maps', radio: 'HF radio', satellites: 'Satellites', power: 'Power',
}
const codes = Object.keys(scaleNames) as ScaleCode[]

function Timestamp({ value, now }: { value: string; now?: number }) {
  const local = inIndia(value)
  const minutes = now === undefined ? null : Math.floor((now - Date.parse(value)) / 60_000)
  const age = minutes === null ? '' : minutes < 0 ? 'Ahead of device clock'
    : minutes < 1 ? 'Less than 1 min ago' : minutes < 60 ? `${minutes} min ago`
    : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)} d ago`
  return (
    <span className="timestamp">
      <time dateTime={value} title={value}>{local.date}, {local.time}</time>
      {age && <span className="age">{age}</span>}
    </span>
  )
}

const appTime = (ms: number) => new Date(ms).toISOString().slice(0, 19) + 'Z'

function FeedNotice({ feed }: { feed: ReturnType<typeof useToday>['observation' | 'bulletins'] }) {
  if (feed.state === 'loading') return <p role="status">Checking NOAA…</p>
  return (
    <>
      <p className="last-checked">Last checked <Timestamp value={appTime(feed.checkedAt)} /></p>
      {feed.state === 'fallback' && (
        <p className="feed-notice" role="status">
          <strong>{feed.reason === 'stale' ? 'Outdated NOAA observation' : 'Live feed unavailable'}</strong>
          <span>Showing a dated snapshot saved <Timestamp value={appTime(feed.saved.savedAt)} />.</span>
        </p>
      )}
    </>
  )
}

function conditions(current: Observation | undefined) {
  if (!current || codes.every(code => current.scales[code] === null)) return 'Observation unavailable'
  const active = codes.filter(code => (current.scales[code]?.level ?? 0) > 0)
  if (active.length) return active.map(code => `${scaleNames[code]} at ${code}${current.scales[code]?.level}`).join(' · ')
  if (codes.every(code => current.scales[code]?.level === 0)) return 'Space weather is quiet on NOAA’s scales'
  return 'Quiet on reported scales. Some readings are unavailable.'
}

export function Today() {
  const { observation, bulletins, now, refresh } = useToday()
  const current = 'saved' in observation ? observation.saved.data : undefined
  const items = 'saved' in bulletins ? bulletins.saved.data.slice(0, 6) : []
  const latest = items[0]
  const [flareRefresh, setFlareRefresh] = useState(0)
  const flare = useFlare(flareRefresh)
  const [playingFlare, setPlayingFlare] = useState<FlareSelection>()
  const flareInstant = flare?.peak ?? flare?.end
  const [id, setId] = useState<string | null>(null)
  const [topic, setTopic] = useState<Topic>('gps')
  const selected = items.find(item => item.id === id) ?? latest
  const impacts = selected ? bulletinImpacts(selected, topic) : []
  const geography = selected?.message.match(
    /^Potential Impacts:[ \t]*(?:\n[ \t]*)?((?:Area|Region|Geographic)[^\n]*)/im,
  )?.[1]
  const subject = topic === 'satellites' ? 'satellites' : topic === 'power' ? 'power systems' : labels[topic]

  function openFlareReplay(event: MouseEvent<HTMLButtonElement>) {
    if (!flare) return

    // Give the dialog the correct focus target even after touch activation.
    event.currentTarget.focus({ preventScroll: true })
    setPlayingFlare(flare)
  }

  return (
    <main className="today">
      <section className="observation observatory-hero" aria-labelledby="observation-heading">
        <div className="observatory-copy">
          <h1>Today</h1>
          <h2 id="observation-heading">Latest observation</h2>
          <h3 className="current-summary">
            {observation.state === 'fallback' && 'Snapshot · '}
            {observation.state === 'loading' ? 'Checking current conditions' : conditions(current)}
          </h3>
          {current && <p className="reported">Reported <Timestamp value={current.reportedAt} now={now} /></p>}
          <FeedNotice feed={observation} />
          {bulletins.state === 'live' && latest && /^(?:EXTENDED )?WARNING: Geomagnetic/i.test(latest.title)
            && latest.validUntil && now < Date.parse(latest.validUntil) + 60_000 && (
              <p className="observatory-alert" role="status">
                <strong>Geomagnetic warning</strong>
                <span>{latest.title.replace(/^[^:]+:\s*/, '')}</span>
                <a href={alertsSourceUrl}>NOAA warning source</a>
              </p>
          )}
          {flare && (
            <div className="flare-report">
              <button
                type="button"
                className="flare-class"
                aria-haspopup="dialog"
                aria-label={`Open ${flare.className} flare replay`}
                onClick={openFlareReplay}
              >
                {flare.className}
              </button>

              <div>
                <strong>{flare.status === 'sample' ? 'Sample flare' : 'Latest reported flare'}</strong>
                {flareInstant && (
                  <span>
                    {flare.peak ? 'Peak ' : 'Ended '}<Timestamp value={flareInstant} />
                    {flare.status === 'cached' && ' · Cached'}
                  </span>
                )}
              </div>

              <button
                type="button"
                className="flare-replay-action"
                aria-haspopup="dialog"
                onClick={openFlareReplay}
              >
                Replay flare <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
        </div>
        <OrbitCredits />
      </section>

      <section className="panel technology-panel" aria-labelledby="impacts-heading">
        <h2 id="impacts-heading" tabIndex={-1}>What could this bulletin affect?</h2>
        <div className="topic-options" role="group" aria-label="Technology topics">
          {(Object.keys(labels) as Topic[]).map(option => (
            <button type="button" key={option} aria-pressed={option === topic} onClick={() => setTopic(option)}>
              {labels[option]}
              {selected && <span>{bulletinImpacts(selected, option).length ? 'Impact listed' : 'No impact stated'}</span>}
            </button>
          ))}
        </div>
        {selected ? (
          <>
            <p className="publication-context" role="status">
              {selected.id === latest.id ? 'Latest bulletin' : 'Selected earlier bulletin'}
              {bulletins.state === 'fallback' && ' · Saved snapshot'}
              {' · '}<Timestamp value={selected.issuedAt} />
            </p>
            <p className="selected-title">{selected.title}</p>
            <div className="impact-detail" aria-live="polite">
              {impacts.length ? (
                <>
                  <p>Potential impact described by NOAA</p>
                  {impacts.map((impact, index) => <blockquote key={index}>{impact}</blockquote>)}
                  {geography && <p><strong>Geographic qualifier</strong> · {geography}</p>}
                </>
              ) : <p>This bulletin does not state an impact on {subject}.</p>}
            </div>
            <details className="source" key={selected.id}>
              <summary>Read source wording</summary>
              <pre className="bulletin-wording">{selected.message}</pre>
              <a href={alertsSourceUrl}>NOAA SWPC bulletin archive</a>
            </details>
          </>
        ) : <p>{bulletins.state === 'loading' ? 'Checking NOAA bulletins…' : 'No bulletin available to assess impacts.'}</p>}
        <p className="publication-context"><strong>General education</strong> · <a href="#learn">How space weather can affect technology</a></p>
      </section>

      <section className="panel observation-tools" aria-label="Observation tools">
        <div className="field-row">
          <button type="button" className="refresh-button" onClick={() => { refresh(); setFlareRefresh(key => key + 1) }}>Refresh feeds</button>
          <a href={scalesUrl}>NOAA observation feed</a>
          <a href={scalesGuideUrl}>About the scales</a>
        </div>
        <SolarObservation />
      </section>

      <AlertPreferences current={observation.state === 'live' ? current : undefined} />

      <div className="today-status">
        <section className="panel issued" aria-labelledby="issued-heading">
          <h2 id="issued-heading">Latest issued bulletin</h2>
          {latest ? (
            <>
              <h3 className="issued-title">{latest.title}</h3>
              <p className="reported">Issued <Timestamp value={latest.issuedAt} now={now} /></p>
              {latest.validUntil && <p className="reported">
                {now >= Date.parse(latest.validUntil) + 60_000 ? 'Stated window ended ' : 'Stated end '}
                <Timestamp value={latest.validUntil} />
              </p>}
            </>
          ) : bulletins.state === 'live' ? <p>NOAA returned no recent bulletins.</p> : null}
          <FeedNotice feed={bulletins} />
          <a href={alertsSourceUrl}>NOAA SWPC bulletin source</a>
        </section>
        <section className="panel activity" aria-labelledby="activity-heading">
          <h2 id="activity-heading">Recent activity</h2>
          {bulletins.state === 'fallback' && <p>From the dated bulletin snapshot.</p>}
          <ol>
            {items.map((item, index) => (
              <li key={item.id}>
                <button type="button" aria-pressed={selected?.id === item.id} onClick={() => {
                  setId(index === 0 ? null : item.id)
                  document.getElementById('impacts-heading')?.focus()
                }}>
                  {item.title}
                  <Timestamp value={item.issuedAt} />
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {playingFlare && <TodayReplay record={playingFlare} onClose={() => setPlayingFlare(undefined)} />}
    </main>
  )
}
