import { useCallback, useEffect, useRef, useState } from 'react'
import { art } from './assets'
import { CinemaDialog } from './CinemaDialog'
import { Atmosphere, RadioReceiver, Transit } from './LessonVisuals'
import { chapters, clamp, fade } from './timeline'
import { VisualStage } from './VisualStage'
import type { View } from './worksite'

export type LessonEntry = { chapter: number; all: boolean }
type AudioMode = 'narration' | 'radio' | null

const cumulative = chapters.reduce<number[]>((times, chapter) => [...times, times.at(-1)! + chapter.seconds], [0])

const descriptions = [
  ['Magnetic loops trace the solar active region.', 'The field shifts. A small patch of hot plasma brightens.', 'The flare has released a burst of radiation.'],
  ['The flare sends a burst of X-rays outward at light speed.', 'GOES records rising X-ray flux as the pulse arrives near Earth.'],
  ['Flare radiation reaches the sunlit upper atmosphere.', 'As ionization increases in the D region, the passing HF signal loses strength.'],
  ['Hear and compare the same transmission under two reception conditions.'],
]

function chapterCaption(chapter: number, fraction: number) {
  if (chapter === 0) return descriptions[0][fraction < .33 ? 0 : fraction < .80 ? 1 : 2]
  if (chapter === 1) return descriptions[1][fraction < .62 ? 0 : 1]
  if (chapter === 2) return descriptions[2][fraction < .41 ? 0 : 1]
  return descriptions[3][0]
}

export function LearnCinema({ entry, onClose }: { entry: LessonEntry; onClose: () => void }) {
  const [view, setView] = useState<View>('helmet')
  const [chapter, setChapter] = useState(entry.chapter)
  const [seconds, setSeconds] = useState(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [audioMode, setAudioMode] = useState<AudioMode>(null)
  const [clean, setClean] = useState(false)
  const [detail, setDetail] = useState(false)
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [audioError, setAudioError] = useState<Exclude<AudioMode, null> | null>(null)
  const narrations = useRef<(HTMLAudioElement | null)[]>([])
  const receiver = useRef<HTMLAudioElement>(null)
  const position = useRef(cumulative[entry.chapter])
  const limit = useRef(entry.all ? cumulative.at(-1)! : cumulative[entry.chapter + 1])
  const audioModeRef = useRef<AudioMode>(null)

  const sync = useCallback((global: number) => {
    let index = Math.min(chapters.length - 1, cumulative.findLastIndex(start => start <= global))
    // A chapter-only run holds its closing frame. A sequence continues at the next chapter.
    if (global === limit.current && global > 0 && global === cumulative[index]) index--
    const local = global - cumulative[index]
    setChapter(index)
    setSeconds(local)
    return { index, local }
  }, [])

  const useAudio = useCallback((index: number, local: number, play: boolean, force = false) => {
    const mode = audioModeRef.current
    const audio = mode === 'narration' ? narrations.current[index]
      : mode === 'radio' && index === 3 ? receiver.current : null
    narrations.current.forEach(track => { if (track && track !== audio) track.pause() })
    if (receiver.current && receiver.current !== audio) receiver.current.pause()

    if (!audio || !play || document.hidden) {
      audio?.pause()
      if (audio && (force || Math.abs(audio.currentTime - local) > .24)) audio.currentTime = local
      return
    }
    if (force || Math.abs(audio.currentTime - local) > .25) audio.currentTime = local
    if (audio.paused && !audio.ended) {
      void audio.play().catch(error => {
        if (error.name !== 'AbortError') setAudioError(mode)
      })
    }
  }, [])

  function jump(index: number, local = 0) {
    position.current = cumulative[index] + local
    const selected = sync(position.current)
    useAudio(selected.index, selected.local, playing, true)
  }

  function select(event: React.ChangeEvent<HTMLSelectElement>) {
    const index = Number(event.currentTarget.value)
    limit.current = entry.all ? cumulative.at(-1)! : cumulative[index + 1]
    jump(index)
  }

  function toggleAudio(mode: Exclude<AudioMode, null>) {
    const next = audioModeRef.current === mode ? null : mode
    audioModeRef.current = next
    setAudioMode(next)
    setAudioError(null)
    useAudio(chapter, seconds, playing, true)
  }

  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => {
      setReduce(mq.matches)
      if (mq.matches) setPlaying(false)
    }
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    const audio = receiver.current
    let frame = 0
    let previous: number | null = null
    function advance(now: number) {
      const elapsed = previous === null ? 0 : (now - previous) / 1000
      previous = now
      position.current = Math.min(limit.current, position.current + elapsed)
      const { index, local } = sync(position.current)
      const finished = position.current >= limit.current
      useAudio(index, local, !finished)
      if (finished) setPlaying(false)
      else frame = requestAnimationFrame(advance)
    }
    function visibility() {
      cancelAnimationFrame(frame)
      previous = null
      if (playing && !document.hidden) frame = requestAnimationFrame(advance)
      else {
        narrations.current.forEach(track => track?.pause())
        audio?.pause()
      }
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      cancelAnimationFrame(frame)
      narrations.current.forEach(track => track?.pause())
      audio?.pause()
    }
  }, [playing, sync, useAudio])

  function togglePlayback() {
    if (!playing && position.current >= limit.current) {
      const start = entry.all ? entry.chapter : chapter
      jump(start)
    }
    useAudio(chapter, seconds, !playing)
    setPlaying(!playing)
  }

  const definition = chapters[chapter]
  const fraction = clamp(seconds / definition.seconds)
  const rendered = chapter === 0 && reduce ? (fraction < .19 ? .06 : fraction < .49 ? .28 : fraction < .83 ? .70 : .93) : fraction
  const cutFade = chapter === 0 && !reduce
    ? Math.max(fade(fraction, .16, .19, .19, .23), fade(fraction, .80, .83, .83, .88)) * .85 : 0
  const helmetMask = view === 'helmet' && ((chapter === 0 && (rendered < .19 || rendered >= .83)) || chapter === 2)

  return <CinemaDialog title="Flarecast orbital lesson" onClose={onClose}>
    <div className="cin-frame cin-learn" data-experience="learn" data-chapter={chapter + 1}
      data-camera={view} data-playing={playing} data-playhead={seconds.toFixed(2)}>
      <VisualStage mode="learn" progress={rendered} chapter={chapter} view={view} />
      {chapter === 1 && <Transit progress={fraction} />}
      {chapter === 2 && <Atmosphere progress={fraction} />}
      {chapter === 3 && <RadioReceiver seconds={seconds} clean={clean} />}
      {helmetMask && <div className="cin-visor" aria-hidden="true" />}
      {cutFade > 0 && <div className="cin-cut" style={{ opacity: cutFade, backgroundColor: fraction < .24 ? '#160b08' : '#080d16' }} />}
      <div className="cin-top">
        <span className="cin-brand">Illustrated lesson</span>
        <div className="cin-actions">
          <div className="cin-camera" role="group" aria-label="Camera">
            <button type="button" aria-pressed={view === 'helmet'} onClick={() => setView('helmet')}>Helmet POV</button>
            <button type="button" aria-pressed={view === 'exterior'} onClick={() => setView('exterior')}>Exterior camera</button>
          </div>
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </div>
      {!clean && <div className="cin-caption">
        <h2>{definition.name}</h2>
        <p>{chapterCaption(chapter, fraction)}</p>
        {detail && <p className="cin-more">{definition.detail}{chapter !== 0 && <> <a href="https://www.spaceweather.gov/phenomena/solar-flares-radio-blackouts">NOAA SWPC</a></>}</p>}
      </div>}
      <div className="cin-footer cin-lesson-footer">
        <div className="cin-scrub">
          <label className="cin-sr" htmlFor="lesson-seek">Chapter playhead</label>
          <input id="lesson-seek" type="range" min="0" max={definition.seconds} step=".1" value={Math.min(definition.seconds, seconds)}
            onChange={event => {
              const last = event.currentTarget.valueAsNumber
              // The end of an interior chapter remains on screen until playback resumes.
              jump(chapter, last === definition.seconds && chapter < chapters.length - 1 ? last - .001 : last)
            }} />
          <span aria-hidden="true">{Math.floor(seconds)}s / {definition.seconds}s</span>
        </div>
        <div className="cin-transport">
          <button type="button" onClick={togglePlayback}>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" onClick={() => jump(chapter)}>Replay</button>
          <button type="button" aria-pressed={audioMode === 'narration'} onClick={() => toggleAudio('narration')}>
            {audioMode === 'narration' ? 'Mute narration' : 'Hear narration'}
          </button>
          {chapter === 3 && <button type="button" aria-pressed={audioMode === 'radio'} onClick={() => toggleAudio('radio')}>
            {audioMode === 'radio' ? 'Mute radio audio' : 'Hear radio audio'}
          </button>}
          <label className="cin-sr" htmlFor="cin-chapter">Chapter</label>
          <select id="cin-chapter" value={chapter} onChange={select}>
            {chapters.map((item, index) => <option key={item.name} value={index}>{index + 1} · {item.short}</option>)}
          </select>
          <button type="button" aria-pressed={clean} onClick={() => setClean(!clean)}>{clean ? 'Show captions' : 'Hide captions'}</button>
          {!clean && <button type="button" aria-expanded={detail} onClick={() => setDetail(!detail)}>Details</button>}
        </div>
        {audioError && <p className="cin-audio-notice" role="status">
          {audioError === 'narration' ? 'Narration unavailable. The chapter captions remain available.'
            : 'Radio audio unavailable. Both signal traces are visible.'}
        </p>}
      </div>
      {art.narration.map((src, index) => (
        <audio
          key={src}
          ref={element => { narrations.current[index] = element }}
          src={src}
          preload="none"
          aria-hidden="true"
        />
      ))}
      <audio ref={receiver} src={art.radio} preload="none" />
    </div>
  </CinemaDialog>
}
