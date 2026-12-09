import { useId, useState } from 'react'
import { earth, sun } from './ObservatorySky'
import './lesson.css'

const steps = [
  {
    title: 'Sunlit Earth',
    caption: 'Flare radiation reaches the sun-facing hemisphere. Its lower ionosphere can change soon after the radiation arrives.',
  },
  {
    title: 'The ionosphere',
    caption: 'The blue band shows the lower ionosphere’s D region, where flare-driven ionization can increase HF absorption. Layer thickness is exaggerated.',
  },
  {
    title: 'HF radio',
    caption: 'In typical conditions, the upper ionosphere can bend an HF signal back toward Earth. During a flare, increased absorption lower down can make the received signal weaker.',
  },
]

function EarthDisc({ x, y, radius }: { x: number; y: number; radius: number }) {
  const crop = useId()

  return (
    <>
      <defs>
        <clipPath id={crop}><circle cx={x} cy={y} r={radius} /></clipPath>
      </defs>
      <g clipPath={`url(#${crop})`}>
        <circle cx={x} cy={y} r={radius} className="diagram-ocean" />
        <image
          href={earth}
          x={x - radius * 1.51}
          y={y - radius * 1.535}
          width={radius * 3.02}
          height={radius * 3.02}
        />
      </g>
      <circle cx={x} cy={y} r={radius} className="diagram-limb" />
    </>
  )
}

function Dayside() {
  const shadow = useId()
  const arrow = useId()

  return (
    <svg viewBox="0 0 600 295" className="lesson-diagram" aria-hidden="true">
      <defs>
        <linearGradient id={shadow}>
          <stop offset="0" stopColor="#020914" stopOpacity="0" />
          <stop offset=".43" stopColor="#020914" stopOpacity=".28" />
          <stop offset=".6" stopColor="#020914" stopOpacity=".86" />
          <stop offset="1" stopColor="#020914" stopOpacity=".98" />
        </linearGradient>
        <marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
          <path d="M0 0 L7 3 L0 6 Z" fill="#b5dcff" />
        </marker>
      </defs>

      <EarthDisc x={404} y={147} radius={113} />
      <circle cx="404" cy="147" r="113" fill={`url(#${shadow})`} />

      <text x="35" y="105">Radiation from the Sun</text>
      <path d="M43 127 H275" className="diagram-line" markerEnd={`url(#${arrow})`} />
      <text x="35" y="186">Sunlit hemisphere</text>
      <path d="M215 180 H319" className="diagram-leader" />
      <circle cx="319" cy="180" r="4" className="diagram-dot" />
      <text x="354" y="282">Day–night boundary</text>
      <path d="M403 260 V226" className="diagram-leader" />
      <circle cx="403" cy="226" r="4" className="diagram-dot" />
    </svg>
  )
}

function Atmosphere() {
  return (
    <svg viewBox="0 0 600 295" className="lesson-diagram" aria-hidden="true">
      <path d="M-20 263 Q300 112 620 263 V300 H-20Z" className="diagram-ground" />
      <path d="M-20 234 Q300 84 620 234 L620 209 Q300 59 -20 209Z" className="diagram-band" />
      <path d="M-20 209 Q300 59 620 209" className="diagram-line" />
      <text x="48" y="57">D region · HF absorption</text>
      <path d="M188 68 L226 152" className="diagram-leader" />
      <circle cx="226" cy="152" r="4" className="diagram-dot" />
      <text x="356" y="252">Earth’s surface</text>
      <path d="M406 231 L398 195" className="diagram-leader" />
      <circle cx="398" cy="195" r="4" className="diagram-dot" />
      <text x="34" y="278" className="diagram-secondary">Layer thickness exaggerated</text>
    </svg>
  )
}

function RadioPath({ flare }: { flare: boolean }) {
  return (
    <svg viewBox="0 0 600 295" className="lesson-diagram" aria-hidden="true">
      <path d="M0 244 H600 V295 H0Z" className="diagram-ground" />
      <path d="M0 160 H600 V181 H0Z" className="diagram-band" />
      <text x="22" y="151">D region</text>
      <path d="M92 236 Q300 -82 508 236" className={flare ? 'diagram-weakened' : 'diagram-line'} />
      {flare && <path d="M92 236 Q112 204 135 179" className="diagram-line" />}
      <path
        d="M92 244 V226 M81 225 L92 234 L103 225 M508 244 V226 M497 225 L508 234 L519 225"
        className="diagram-line"
      />
      <text x="28" y="275">Transmitter</text>
      <text x="456" y="275">Receiver</text>
      <text x="255" y="57">{flare ? 'Weaker signal' : 'HF radio path'}</text>
      <path d="M313 64 V76" className="diagram-leader" />
      {flare && (
        <>
          <circle cx="141" cy="169" r="5" className="diagram-dot" />
          <text x="160" y="206">Absorption increases</text>
          <path d="M155 191 L141 169" className="diagram-leader" />
        </>
      )}
    </svg>
  )
}

export function IonosphereLesson() {
  const [step, setStep] = useState(0)
  const [flare, setFlare] = useState(false)

  return (
    <div className="ionosphere-lesson">
      <div className="field-row" role="group" aria-label="HF radio lesson steps">
        {steps.map((item, index) => (
          <button type="button" key={item.title} aria-pressed={step === index} onClick={() => setStep(index)}>
            {item.title}
          </button>
        ))}
      </div>

      {step === 2 && (
        <div className="field-row radio-modes" role="group" aria-label="Radio conditions">
          <button type="button" aria-pressed={!flare} onClick={() => setFlare(false)}>Typical conditions</button>
          <button type="button" aria-pressed={flare} onClick={() => setFlare(true)}>During a flare</button>
        </div>
      )}

      <figure>
        {step === 0 ? <Dayside /> : step === 1 ? <Atmosphere /> : <RadioPath flare={flare} />}
        <figcaption aria-live="polite">
          <strong>{steps[step].title} · Schematic</strong>
          <p>{steps[step].caption}</p>
          {step === 2 && <p>{flare
            ? 'Dashed path: the signal can weaken after crossing the D region.'
            : 'Solid path: an example of a signal returning toward Earth.'}</p>}
        </figcaption>
      </figure>
      <p><a href="https://science.nasa.gov/resource/the-blue-marble/">Earth photograph: NASA/JSC</a></p>
    </div>
  )
}

export function GeomagneticLesson() {
  const arrow = useId()

  return (
    <figure className="storm-lesson">
      <svg viewBox="0 0 600 295" className="lesson-diagram" aria-hidden="true">
        <defs>
          <marker id={arrow} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0 0 L7 3 L0 6 Z" fill="#b5dcff" />
          </marker>
        </defs>

        <image href={sun} x="23" y="91" width="106" height="106" className="diagram-sun" />
        <text x="53" y="220">Sun</text>
        <text x="25" y="65">Earth-directed CME</text>
        <path d="M134 146 H330" className="diagram-line cme-flow travel" markerEnd={`url(#${arrow})`} />
        <path
          d="M279 144 C294 70 395 65 585 107 M279 144 C294 218 395 224 585 184
             M304 144 C319 96 403 107 585 125 M304 144 C319 192 403 183 585 164"
          className="magnetic-lines"
        />
        <EarthDisc x={420} y={146} radius={43} />
        <text x="373" y="59">Magnetosphere</text>
        <path d="M442 68 L459 92" className="diagram-leader" />
        <circle cx="459" cy="92" r="4" className="diagram-dot" />
        <text x="396" y="252">Earth</text>
        <text x="28" y="276" className="diagram-secondary">Illustration · distances and timing not to scale</text>
      </svg>

      <figcaption>
        <p>
          <strong>Dashed arrow:</strong> an outward-moving cloud of plasma and magnetic field.{' '}
          <strong>Curved lines:</strong> Earth’s magnetic environment, compressed on the Sun-facing
          side and stretched on the far side.
        </p>
        <p>
          When a CME disturbs that environment, the resulting geomagnetic storm can reduce GPS
          accuracy, increase drag on low-orbit satellites, or induce currents in power grids.
        </p>
        <a href="https://svs.gsfc.nasa.gov/4963/">Sun: NASA/SDO</a>{' · '}
        <a href="https://science.nasa.gov/resource/the-blue-marble/">Earth: NASA/JSC</a>
      </figcaption>
    </figure>
  )
}