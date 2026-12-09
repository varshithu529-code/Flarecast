import { useState } from 'react'
import { GeomagneticLesson, IonosphereLesson } from './IonosphereLesson'
import { may2024Records } from '../data/may-2024'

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
const octoberArchive = 'https://www.ngdc.noaa.gov/stp/space-weather/swpc-products/weekly_reports/PRFs_of_SGD/2024/10/prf2563.pdf#page=6'

const comparison = [
  {
    name: '10 May 2024',
    forecast: mayWarning.predictedScale,
    warning: mayWarning.publishedAt,
    observed: mayAlert.observedScale,
    alert: mayAlert.publishedAt,
    threshold: mayAlert.observedAt,
    source: mayWarning.source.links[0].url,
    observationSource: mayAlert.source.links[1].url,
  },
  {
    name: '10 October 2024',
    forecast: 'G3 or greater',
    warning: '2024-10-10T15:42Z',
    observed: 'G4 (Severe)',
    alert: '2024-10-10T17:05Z',
    threshold: null,
    source: octoberArchive,
    observationSource: 'https://www.spaceweather.gov/news/g4-severe-geomagnetic-storm-levels-continue-be-observed',
  },
]

const utc = (value: string) => value.slice(11, 16) + ' UTC'

export function Learn() {
  const [path, setPath] = useState<keyof typeof paths>('flare')
  const selected = paths[path]

  return (
    <main className="learn">
      <h1>Learn</h1>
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

      <section className="panel" aria-labelledby="comparison-title">
        <h2 id="comparison-title">Compare two geomagnetic storms</h2>
        <p>Both use NOAA’s G scale. The observed levels below come from the selected alerts.</p>
        <div className="comparison-grid">
          {comparison.map(event => (
            <article className="bulletin" key={event.name}>
              <h3>{event.name}</h3>
              <dl>
                <dt>Forecast level</dt><dd>{event.forecast}</dd>
                <dt>Warning issued</dt><dd><time dateTime={event.warning}>{utc(event.warning)}</time></dd>
                <dt>Observed level in alert</dt><dd>{event.observed}</dd>
                <dt>Alert issued</dt><dd><time dateTime={event.alert}>{utc(event.alert)}</time></dd>
                <dt>Threshold reached</dt>
                <dd>{event.threshold ? (
                  <time dateTime={event.threshold}>{utc(event.threshold)}</time>
                ) : 'Not documented in the linked alert log'}</dd>
              </dl>
              <a href={event.source}>NOAA issue log</a>{' · '}
              <a href={event.observationSource}>Observation source</a>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}