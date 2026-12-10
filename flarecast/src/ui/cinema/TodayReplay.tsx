import { useLayoutEffect, useRef, useState } from 'react'
import { flareUrl, inIndia } from '../../domain/flare'
import type { FlareSelection } from '../../domain/flare'
import { CinemaDialog } from './CinemaDialog'
import { VisualStage } from './VisualStage'
import { between, clamp, fade } from './timeline'

const chapters = [
  {
    title: 'At the Sun',
    line: 'Scroll to explore. On touch, swipe up.',
    timing: [0, 0, .175, .245],
  },
  {
    title: 'Leaving the Sun',
    line: 'The flare fades as the Sun recedes.',
    timing: [.205, .275, .398, .46],
  },
  {
    title: 'Crossing space',
    line: 'Earth comes into view. Travel time is compressed.',
    timing: [.421, .487, .66, .733],
  },
  {
    title: 'Approaching Earth',
    line: 'The sunlit horizon comes into view.',
    timing: [.69, .761, .85, .914],
  },
] as const

const stills = [0, .365, .615, .826, .946] as const
const cuts = [.22, .45, .72, .90] as const
const fullyReadable = .978
const motionQuery = '(prefers-reduced-motion: reduce)'

const progressOf = (node: HTMLDivElement) =>
  clamp(node.scrollTop / Math.max(1, node.scrollHeight - node.clientHeight))

export function TodayReplay({ record, onClose }: {
  record: FlareSelection
  onClose: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  const [clean, setClean] = useState(false)
  const [reduced, setReduced] = useState(() => matchMedia(motionQuery).matches)
  const [details, setDetails] = useState(false)

  const complete = progress >= fullyReadable
  const instant = record.peak ?? record.end
  const local = instant ? inIndia(instant) : null
  const checked = inIndia(record.checkedAt)
  const statusLabel = record.status === 'live' ? 'Live NOAA response'
    : record.status === 'cached' ? 'Cached NOAA response' : 'Sample observation'

  const still = cuts.filter(boundary => progress >= boundary).length
  const nearestCut = Math.min(...cuts.map(boundary => Math.abs(progress - boundary)))
  const visualProgress = reduced ? stills[still] : progress
  const stageOpacity = reduced ? between(nearestCut, 0, .018) : 1

  const titleAlpha = between(progress, .902, .937)
  const timeAlpha = between(progress, .925, .958)
  const noteAlpha = between(progress, .942, .974)

  function update(node: HTMLDivElement) {
    const next = progressOf(node)
    if (next < fullyReadable && measure.current?.contains(document.activeElement)) {
      node.focus({ preventScroll: true })
    }
    setProgress(next)
  }

  function seek(next: number) {
    const node = scroller.current
    if (!node) return
    node.scrollTop = clamp(next) * (node.scrollHeight - node.clientHeight)
    update(node)
  }

  useLayoutEffect(() => {
    const node = scroller.current!
    const media = matchMedia(motionQuery)
    const updateMotion = () => setReduced(media.matches)
    const resize = new ResizeObserver(() => update(node))

    media.addEventListener('change', updateMotion)
    resize.observe(node)

    return () => {
      resize.disconnect()
      media.removeEventListener('change', updateMotion)
    }
  }, [])

  return (
    <CinemaDialog title="Illustrated flare replay" onClose={onClose}>
      <div
        className="cin-scroll cin-today-scroll"
        ref={scroller}
        tabIndex={0}
        aria-label="Scroll to explore the flare"
        onScroll={event => update(event.currentTarget)}
        onKeyDown={event => {
          if (event.target !== event.currentTarget) return

          const delta: Record<string, number> = {
            ArrowDown: .018,
            ArrowRight: .018,
            ArrowUp: -.018,
            ArrowLeft: -.018,
            PageDown: .15,
            PageUp: -.15,
            ' ': event.shiftKey ? -.15 : .15,
          }

          const step = delta[event.key]
          if (step === undefined && event.key !== 'Home' && event.key !== 'End') return

          event.preventDefault()
          seek(event.key === 'Home' ? 0
            : event.key === 'End' ? 1
            : progressOf(event.currentTarget) + step)
        }}
      >
        <div className="cin-travel">
          <div className="cin-frame" data-progress={Math.round(progress * 100)} data-experience="today">
            <div className="cin-today-stage" style={{ opacity: stageOpacity }}>
              <VisualStage mode="today" progress={visualProgress} />
            </div>

            <div className="cin-top">
              <span className="cin-brand">Illustrated replay</span>
              <div className="cin-actions">
                <button
                  className="cin-toggle"
                  type="button"
                  aria-pressed={clean}
                  onClick={() => setClean(!clean)}
                >
                  {clean ? 'Show captions' : 'Hide captions'}
                </button>
                <button type="button" onClick={onClose}>Close</button>
              </div>
            </div>

            <div className="cin-today-shortcut">
              <button type="button" onClick={() => {
                if (complete) onClose()
                else {
                  setClean(false)
                  seek(1)
                }
              }}>
                {complete ? 'Back to Today' : 'Skip to measurement'}
              </button>
            </div>

            {!clean && chapters.map(chapter => {
              const [a, b, c, d] = chapter.timing
              const alpha = a === b ? 1 - between(progress, c, d) : fade(progress, a, b, c, d)
              return alpha > 0 && (
                <div
                  key={chapter.title}
                  className="cin-caption cin-today-caption"
                  style={{ opacity: alpha }}
                  aria-hidden={alpha < .5}
                >
                  <h2>{chapter.title}</h2>
                  <p>{chapter.line}</p>
                </div>
              )
            })}

            {!clean && titleAlpha > 0 && (
              <section
                ref={measure}
                className="cin-measure cin-today-measure"
                aria-label="Observed flare measurement"
              >
                <h2 style={{ opacity: titleAlpha }} aria-hidden={titleAlpha < .5}>
                  {record.className} solar flare
                </h2>
                <p style={{ opacity: timeAlpha }} aria-hidden={timeAlpha < .5}>
                  {instant && local
                    ? <>{record.peak ? 'Peak at' : 'Ended at'} <time dateTime={instant}>{local.time}</time></>
                    : 'Peak time unavailable'}
                </p>
                <p style={{ opacity: noteAlpha }} aria-hidden={noteAlpha < .5}>
                  {record.peak
                    ? 'The class describes the flare’s peak X-ray intensity.'
                    : 'The class describes the flare’s reported X-ray intensity.'}
                </p>

                {complete && (
                  <>
                    <button
                      type="button"
                      aria-expanded={details}
                      aria-controls={details ? 'flare-details' : undefined}
                      onClick={() => setDetails(!details)}
                    >
                      Observation details
                    </button>

                    {details && (
                      <div className="cin-source" id="flare-details">
                        <dl>
                          {local && instant && (
                            <>
                              <dt>Local date</dt><dd>{local.date}</dd>
                              <dt>Original UTC</dt><dd><time dateTime={instant}>{instant}</time></dd>
                            </>
                          )}
                          <dt>Status</dt><dd>{statusLabel}</dd>
                          <dt>Last checked</dt>
                          <dd>
                            <time dateTime={new Date(record.checkedAt).toISOString()}>
                              {checked.date}, {checked.time}
                            </time>
                          </dd>
                        </dl>
                        <a href={flareUrl}>NOAA SWPC · GOES X-ray flare feed</a>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </CinemaDialog>
  )
}