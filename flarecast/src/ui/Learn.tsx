import { useState } from 'react'
import { GeomagneticLesson, IonosphereLesson } from './IonosphereLesson'
import { may2024Records } from '../data/may-2024'
import { LearnCinema } from './cinema/LearnCinema'
import { CinemaCredits } from './cinema/CinemaCredits'
import type { LessonEntry } from './cinema/LearnCinema'
import { chapters } from './cinema/timeline'
import { inIndia } from '../domain/flare'

const paths = {
  flare: {
    title: 'Solar flares and HF radio',
    source: 'https://www.spaceweather.gov/phenomena/solar-flares-radio-blackouts',
  },
  storm: {
    title: 'Geomagnetic storms and technology',
    source: 'https://www.spaceweather.gov/impacts',
  },
}

const [mayWarning, mayAlert] = may2024Records
const forecastThreshold = 'G3 (Strong) or greater'

const comparison = [
  {
    name: '10 May 2024',
    warning: mayWarning.publishedAt,
    threshold: mayAlert.observedAt,
    thresholdSource: null,
    alert: mayAlert.publishedAt,
    level: mayAlert.observedScale,
    links: [
      {
        label: 'NOAA weekly issue log · warning (PDF)',
        url: mayWarning.source.links[0].url,
      },
      {
        label: 'NOAA weekly issue log · alert (PDF)',
        url: mayAlert.source.links[0].url,
      },
      {
        label: 'Original NOAA alert text · forwarded copy',
        url: mayAlert.source.links[1].url,
      },
      {
        label: 'Transpower event log · threshold corroboration (PDF)',
        url: mayWarning.source.links[1].url,
      },
    ],
  },
  {
    name: '10 October 2024',
    warning: '2024-10-10T15:42Z',
    threshold: '2024-10-10T16:57Z',
    thresholdSource: 'SWPC statement quoted by KSAT',
    alert: '2024-10-10T17:05Z',
    level: 'G4 (Severe)',
    links: [
      {
        label: 'NOAA weekly issue log · warning and alert (PDF)',
        url: 'https://www.ngdc.noaa.gov/stp/space-weather/swpc-products/weekly_reports/PRFs_of_SGD/2024/10/prf2563.pdf#page=6',
      },
      {
        label: 'NOAA’s later G4 update',
        url: 'https://www.spaceweather.gov/news/g4-severe-geomagnetic-storm-levels-continue-be-observed',
      },
      {
        label: 'SWPC threshold time quoted by KSAT',
        url: 'https://www.ksat.com/weather/2024/10/10/geomagnetic-storm-watch-impact-on-texas-and-san-antonio/',
      },
    ],
  },
] as const

const minutesBetween = (first: string, second: string) =>
  (Date.parse(second) - Date.parse(first)) / 60_000

function ComparisonTime({ at, utc = false }: { at: string; utc?: boolean }) {
  const local = inIndia(at)

  return (
    <time dateTime={at}>
      {utc ? at.replace('T', ' ').replace('Z', ' UTC') : `${local.date}, ${local.time}`}
    </time>
  )
}

function StormComparison() {
  return (
    <section className="panel" aria-labelledby="comparison-title">
      <h2 id="comparison-title">From warning to alert</h2>
      <p>
        A warning tells you what forecasters expect. An alert reports what instruments have
        detected. Follow two historical storms to see how those times can differ.
      </p>
      <p>
        G4 falls within a forecast of G3 or greater. Each card shows the level reported in
        the selected alert.
      </p>

      <div className="comparison-grid">
        {comparison.map(event => (
          <article className="bulletin" key={event.name}>
            <h3>{event.name}</h3>

            <dl>
              <dt>Warning issued</dt>
              <dd><ComparisonTime at={event.warning} /> · {forecastThreshold} expected</dd>

              <dt>Threshold reached</dt>
              <dd>
                <ComparisonTime at={event.threshold} /> · {event.level} observed
                {event.thresholdSource && <> ({event.thresholdSource})</>}
              </dd>

              <dt>Alert issued</dt>
              <dd><ComparisonTime at={event.alert} /> · {event.level} reported</dd>
            </dl>

            <p>
              {event.thresholdSource ? 'The reported G4 threshold came' : 'G4 was observed'}
              {' '}{minutesBetween(event.warning, event.threshold)} minutes after the warning.
              {' '}NOAA issued the alert {minutesBetween(event.threshold, event.alert)} minutes later.
            </p>

            <details className="source">
              <summary>Sources and UTC times</summary>
              <dl>
                <dt>Warning issued</dt>
                <dd><ComparisonTime at={event.warning} utc /></dd>
                <dt>Threshold reached</dt>
                <dd><ComparisonTime at={event.threshold} utc /></dd>
                <dt>Alert issued</dt>
                <dd><ComparisonTime at={event.alert} utc /></dd>
              </dl>

              {event.thresholdSource && (
                <p>The NOAA weekly issue log leaves the threshold time blank.</p>
              )}

              <ul>
                {event.links.map(link => (
                  <li key={link.url}><a href={link.url}>{link.label}</a></li>
                ))}
              </ul>
            </details>
          </article>
        ))}
      </div>
    </section>
  )
}
export function Learn() {
  const [path, setPath] = useState<keyof typeof paths>('flare')
  const selected = paths[path]
  const [entry, setEntry] = useState<LessonEntry>()

  return (
    <main className="learn">
      <h1>Learn</h1>
      <section className="panel cin-launch" aria-labelledby="orbit-lesson">
        <div>
          <h2 id="orbit-lesson">Solar flares from orbit</h2>
          <button type="button" onClick={() => setEntry({ chapter: 0, all: true })}>Play all chapters</button>
        </div>
        <ol>
          {chapters.map((chapter, index) => (
            <li key={chapter.name}><button type="button" onClick={() => setEntry({ chapter: index, all: false })}>{chapter.name}</button></li>
          ))}
        </ol>
        <details className="source"><summary>Cinematic credits</summary><CinemaCredits orbital /></details>
      </section>
      <section className="panel" aria-labelledby="diagram-title">
        <h2 id="diagram-title">From the Sun to Earth</h2>
        <div className="field-row" role="group" aria-label="Sun–Earth paths">
          {(Object.keys(paths) as (keyof typeof paths)[]).map(option => (
            <button type="button" key={option} aria-pressed={path === option} onClick={() => setPath(option)}>
              {paths[option].title}
            </button>
          ))}
        </div>
        {path === 'flare' ? <IonosphereLesson /> : <GeomagneticLesson />}
        <a href={selected.source}>NOAA SWPC explanation</a>
        <details className="source">
          <summary>Glossary</summary>
          <dl>
            <dt>Solar flare</dt><dd>A burst of radiation from the Sun.</dd>
            <dt>CME</dt><dd>A coronal mass ejection carries plasma and magnetic field away from the Sun.</dd>
            <dt>Ionosphere</dt><dd>An electrically charged region of the atmosphere that affects radio signals.</dd>
            <dt>HF radio</dt><dd>High-frequency radio used for long-distance communication.</dd>
            <dt>Geomagnetic storm</dt><dd>A large disturbance in Earth’s magnetic field.</dd>
          </dl>
          <a href="https://www.spaceweather.gov/content/space-weather-glossary">NOAA SWPC glossary</a>
        </details>
      </section>

      <StormComparison />
      {entry && <LearnCinema entry={entry} onClose={() => setEntry(undefined)} />}
    </main>
  )
}
