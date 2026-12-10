import { useState } from 'react'
import { getReplaySnapshot } from '../application/replay'
import { questions, storyCheckpoints } from '../application/story'
import type { Question } from '../application/story'
import type { Record, UtcMinute } from '../domain/replay'
import { RecentStormReplay, replayTime, useRecentStormReplay } from './RecentStormReplay'

const format = replayTime
const labels = { warning: 'Warning', extension: 'Extended warning', alert: 'Alert' }

function Evidence({ record }: { record: Record }) {
  return (
    <details className="source">
      <summary>Read source wording</summary>
      <blockquote>{record.source.excerpt}</blockquote>
      <p>Issued UTC · <time dateTime={record.publishedAt}>{record.publishedAt}</time></p>
      {record.type === 'alert'
        ? <p>Threshold UTC · <time dateTime={record.observedAt}>{record.observedAt}</time></p>
        : <p>Forecast window UTC · {record.validity.from} – {record.validity.to}</p>}
      <ul>
        {record.source.links.map(link => (
          <li key={link.url}><a href={link.url}>{link.label}</a></li>
        ))}
      </ul>
      <p className="source-label">External archives can include later records.</p>
    </details>
  )
}

function Quiz({ question, record }: { question: Question; record: Record }) {
  const [choice, setChoice] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)

  return (
    <section className="panel">
      <h2>Classroom question</h2>
      <fieldset disabled={revealed}>
        <legend>{question.question}</legend>
        {question.options.map((option, index) => (
          <label className="quiz-option" key={option}>
            <input
              type="radio"
              name="classroom-answer"
              checked={choice === index}
              onChange={() => setChoice(index)}
            />
            {option}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        disabled={choice === null || revealed}
        onClick={() => setRevealed(true)}
      >
        Reveal answer
      </button>
      {revealed && (
        <div>
          <p role="status">
            <strong>{choice === question.answer ? 'Correct.' : 'Review the evidence.'}</strong>
            {' '}{question.explanation}
          </p>
          <Evidence record={record} />
        </div>
      )}
    </section>
  )
}

type Props = { records: readonly Record[]; steps: readonly [UtcMinute, ...UtcMinute[]] }

function HistoricalReplay({ records, steps }: Props) {
  const [at, setAt] = useState(steps[0])
  const [classroom, setClassroom] = useState(false)

  const snapshot = getReplaySnapshot(records, at)
  const checkpoints = storyCheckpoints(records, steps)
  const previous = checkpoints.findLast(time => time < at)
  const next = checkpoints.find(time => time > at)
  const latest = snapshot.published.at(-1)
  const latestAlert = snapshot.observations.at(-1)
  const ended = snapshot.warnings.find(w => w.originalStatus === 'ended')
  const extension = snapshot.warnings.find(w => w.effective.type === 'extension' && w.status === 'in-effect')
  const question = questions[at as keyof typeof questions]
  const evidence = question && snapshot.published.find(record => record.id === question.evidence)

  const headline = ended ? 'The original warning period ended'
    : latest?.type === 'extension' ? 'NOAA extends the warning'
    : latest?.type === 'alert' ? 'NOAA publishes evidence of G4 conditions'
    : latest?.type === 'warning' ? 'NOAA issues a G3-or-greater warning'
    : 'Before the warning was issued'

  return (
    <>
      <p className="historical">Historical replay · Gannon storm, May 2024</p>
      <p>NOAA bulletin timeline · {format(steps[0])} – {format(steps.at(-1)!)}.</p>
      <p>
        A warning, an alert and a warning extension from the{' '}
        <a href={records[0]?.source.links[0]?.url}>NOAA issue archive</a>.
      </p>

      <section className="panel story-panel" aria-labelledby="story-headline">
        <h2 id="story-headline" aria-live="polite">{headline}</h2>
        {!latest && <p>No selected bulletin had been published by this time.</p>}
        {latest?.type === 'warning' && (
          <p>{latest.predictedScale} was expected. This bulletin contains no storm observation.</p>
        )}
        {ended && (
          <p>The original period ended at {format(ended.original.validity.to)}. Its bulletin remains in the record below.</p>
        )}
        {extension && (
          <p>The extension remains active through <strong>{format(extension.effective.validity.to)}</strong>.</p>
        )}
        {latestAlert && (
          <dl className="evidence-clock" aria-label="Observation and publication times">
            <div><dt>G4 threshold reached</dt><dd>{format(latestAlert.observedAt)}</dd></div>
            <div><dt>NOAA alert published</dt><dd>{format(latestAlert.publishedAt)}</dd></div>
          </dl>
        )}
        {latest?.type === 'alert' && (
          <p>The alert made the observation public in this replay five minutes after the threshold was reached.</p>
        )}

        <p className="publication-context">Replay clock · <time dateTime={at}>{format(at)}</time></p>
        <div className="field-row">
          <button type="button" aria-disabled={!previous} onClick={() => previous && setAt(previous)}>
            Previous update
          </button>
          <button type="button" aria-disabled={!next} onClick={() => next && setAt(next)}>
            Next update
          </button>
          <label>
            <input type="checkbox" checked={classroom} onChange={e => setClassroom(e.target.checked)} />
            {' '}Classroom mode
          </label>
        </div>

        <details className="source">
          <summary>All checkpoints</summary>
          <p>Replay clock UTC · <time dateTime={at}>{at}</time></p>
          <label>
            Replay checkpoint{' '}
            <select value={at} onChange={e => {
              const point = steps.find(step => step === e.target.value)
              if (point) setAt(point)
            }}>
              {steps.map(step => <option value={step} key={step}>{format(step)}</option>)}
            </select>
          </label>
        </details>
      </section>

      {classroom && (question && evidence
        ? <Quiz key={at} question={question} record={evidence} />
        : <p className="publication-context">Classroom questions appear at selected updates.</p>)}

      <section className="panel" aria-labelledby="published-heading">
        <h2 id="published-heading">What had NOAA published by this moment?</h2>
        <div key={at}>
          {snapshot.published.length === 0 && <p>No bulletins shown by this time in this replay.</p>}
          {snapshot.published.map(record => (
            <article className="bulletin" key={record.id} aria-label={labels[record.type]}>
              <p className="product-type">
                {labels[record.type]} · <time dateTime={record.publishedAt}>Issued {format(record.publishedAt)}</time>
              </p>
              {record.type === 'alert' ? (
                <h3>{record.observedScale} observed · {format(record.observedAt)}</h3>
              ) : (
                <>
                  <h3>{record.predictedScale} expected</h3>
                  <p>Forecast window {format(record.validity.from)} to {format(record.validity.to)}.</p>
                  <p>Observation time unavailable in this bulletin.</p>
                </>
              )}
              <Evidence record={record} />
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

export function StormReplay(props: Props) {
  const { result, retry } = useRecentStormReplay()
  const [choice, setChoice] = useState<'recent' | 'historical'>('recent')

  const recent = result.status === 'live' || result.status === 'cached' ? result : undefined
  const historical = choice === 'historical' || result.status === 'unavailable'

  return (
    <main className="replay-story">
      <h1>Storm Replay</h1>
      <div className="field-row" role="group" aria-label="Replay dataset">
        <button
          type="button"
          aria-pressed={!historical}
          disabled={result.status === 'unavailable'}
          onClick={() => setChoice('recent')}
        >
          Recent activity
        </button>
        <button type="button" aria-pressed={historical} onClick={() => setChoice('historical')}>
          Historical replay
        </button>
        <button type="button" disabled={result.status === 'loading'} onClick={retry}>
          Check NOAA again
        </button>
      </div>

      <p role="status">
        {result.status === 'loading'
          ? 'Checking NOAA for recent observations…'
          : `Recent feed last checked · ${replayTime(result.checkedAt)}`}
        {result.status === 'unavailable' &&
          ' · A usable recent window is unavailable. The historical replay is available below.'}
      </p>

      {historical ? <HistoricalReplay {...props} /> : recent && (
        <>
          <p className="historical">
            Recent activity · {recent.status === 'cached' ? 'Cached NOAA response' : 'NOAA SWPC'}
          </p>
          {recent.status === 'cached' && (
            <p>
              Latest check could not load a usable current window.
              Cached response retrieved {replayTime(recent.series.retrievedAt)}.
            </p>
          )}
          <RecentStormReplay key={recent.series.retrievedAt} series={recent.series} />
        </>
      )}
    </main>
  )
}