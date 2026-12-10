import { useId } from 'react'
import { between, fade, mix, radioPhrase, radioStart, range } from './timeline'

const trace: readonly (readonly number[])[] = [0, 1].map(condition =>
  Array.from({ length: 96 }, (_, sample) => {
    const phase = sample * 0.45
    const envelope = Math.sin(sample * 0.085) ** 2 * (0.25 + 0.75 * Math.sin(sample * 0.035 + 1) ** 2)
    const voice = Math.abs(Math.sin(phase) + 0.42 * Math.sin(phase * 2.7)) * envelope
    return voice * (condition === 0 ? 0.16 : 0.055) + (condition === 0 ? 0.004 : 0.009)
  }),
)

export function Transit({ progress }: { progress: number }) {
  const pulse = range(progress, .20, .62)
  const arrival = between(progress, .62, .75)
  const signal = Array.from({ length: 120 }, (_, i) => {
    const x = i / 119
    const quiet = Math.sin(i * .65) * 1.3 + Math.sin(i * 1.83) * .7
    const rise = x > .4 ? 48 * Math.exp(-Math.pow((x - .59) / (x < .59 ? .10 : .23), 2)) : 0
    return `${i ? 'L' : 'M'}${12 + x * 276} ${63 - quiet - arrival * rise}`
  }).join(' ')
  const wave = 28 + 45 * pulse
  return <>
    <svg className="cin-event-plane" viewBox="0 0 1000 620" preserveAspectRatio="none" aria-hidden="true">
      <path d="M255 248 H748" stroke="#7ba9bc" strokeWidth="1" strokeDasharray="3 8" opacity=".60" vectorEffect="non-scaling-stroke" />
      {progress > .19 && [0, 1, 2, 3].map(i => {
        const x = (wave - i * 1.8) * 10
        return <path key={i} d={`M${x - 7} ${218 + i * 4} Q${x + 19} 248 ${x - 7} ${278 - i * 4}`}
          fill="none" stroke="#ffc16b" strokeWidth={i === 0 ? 2 : 1}
          opacity={(1 - i * .20) * (1 - between(progress, .66, .79))} vectorEffect="non-scaling-stroke" />
      })}
    </svg>
    <div className="cin-arrival" aria-hidden="true" style={{
      opacity: fade(progress, .59, .66, .76, .91), transform: `translate(-50%, -50%) scale(${mix(.86, 1.17, arrival)})`,
    }} />
    <div className="cin-transit-label" aria-hidden="true"><span>Sun</span><span>Earth</span></div>
    <div className="cin-path-label">{progress < .62 ? 'X-ray pulse · travel time compressed' : 'Arrival near Earth · about 8 minutes after emission'}</div>
    <div className="cin-flux cin-instrument">
      <div><strong>GOES X-ray Sensor</strong><span>0.1–0.8 nm · simulated flux</span></div>
      <svg viewBox="0 0 300 84" role="img" aria-label={progress < .65 ? 'Steady X-ray flux' : 'X-ray flux rising after the pulse arrives'}>
        <path className="cin-graph-grid" d="M12 15H288M12 40H288M12 65H288M12 13V73M81 13V73M150 13V73M219 13V73M288 13V73" />
        <path d={signal} fill="none" stroke="#ffd48b" strokeWidth="2" />
      </svg>
    </div>
  </>
}

export function Atmosphere({ progress }: { progress: number }) {
  const key = useId()
  const focus = between(progress, .11, .27)
  const opened = between(progress, .23, .43)
  const absorption = between(progress, .43, .77)
  const propagation = range(progress, .43, .91)
  const q = 1 - propagation
  const x = mix(68, 528, propagation)
  const y = q * q * 223 + 2 * q * propagation * -80 + propagation * propagation * 223
  const beamIntensity = 1 - absorption * between(propagation, .11, .83) * .85

  return <>
    <svg className="cin-event-plane" viewBox="0 0 1000 620" preserveAspectRatio="none" aria-hidden="true">
      {[{ kind: 'wide', x: 814, y: 389 }, { kind: 'tall', x: 852, y: 327 }].map(({ kind, x, y }) =>
        <g className={`cin-target-${kind}`} key={kind}>
          <ellipse cx={x} cy={y} rx={15 + 12 * opened} ry={8 + 8 * opened} fill="#50c6ff31"
            stroke="#9fe7ff" strokeWidth="1.5" opacity={focus} vectorEffect="non-scaling-stroke" />
          <path d={`M${x} ${y - 11} L${x} ${y - 43} L${x - 105} 258`}
            fill="none" stroke="#a1dfff" strokeWidth="1.2" opacity={opened} vectorEffect="non-scaling-stroke" />
        </g>)}
    </svg>
    <section className="cin-atmosphere cin-instrument" aria-label="Magnification of the sunlit D region" style={{
      opacity: opened, transform: `translateY(${(1 - opened) * 12}px) scale(${mix(.92, 1, opened)})`,
      visibility: opened ? 'visible' : 'hidden',
    }}>
      <div className="cin-instrument-heading"><strong>Sunlit ionosphere</strong><span>Layer heights exaggerated</span></div>
      <svg viewBox="0 0 600 268" role="img" aria-label="HF ray passes through the absorbing D region twice and reaches the receiver at lower strength">
        <defs>
          <linearGradient id={key + 'ground'} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#295982" /><stop offset="1" stopColor="#06111f" />
          </linearGradient>
          <linearGradient id={key + 'hf'} x1="0" x2="1">
            <stop stopColor="#7cecff" /><stop offset=".24" stopColor="#8de4ff" stopOpacity={1 - .52 * absorption} />
            <stop offset="1" stopColor="#8de4ff" stopOpacity={1 - .83 * absorption} />
          </linearGradient>
        </defs>
        <path d="M0 232 Q300 126 600 232 V268 H0Z" fill={`url(#${key}ground)`} stroke="#507fa5" />
        <path d="M0 186 Q300 80 600 186 L600 163 Q300 57 0 163Z" fill={`rgba(244,155,86,${.18 + absorption * .35})`} stroke="#da9e6e" strokeOpacity=".65" />
        <path d="M0 106 Q300 0 600 106" stroke="#63a6d1" strokeWidth="1.6" strokeDasharray="5 8" fill="none" />
        <text x="22" y="88" fill="#96caec">Upper ionosphere</text>
        <text x="20" y="141" fill="#ffc38d">D region</text>
        <text x="17" y="257" fill="#bedbeb">Transmitter</text><text x="486" y="257" fill="#bedbeb">Receiver</text>
        <path d="M69 232V211m-12 -4 12 10 12 -10M528 232V211m-12 -4 12 10 12 -10" stroke="#bcecff" strokeWidth="2" fill="none" />
        <path d="M68 223 Q298 -80 528 223" stroke="#aad5ea" strokeDasharray="3 6" opacity=".32" fill="none" />
        <path d="M68 223 Q298 -80 528 223" pathLength="1" stroke={`url(#${key}hf)`}
          strokeDasharray={`${propagation} 1`} strokeWidth="3" opacity={propagation > 0 ? 1 : 0} fill="none" />
        {progress > .43 && <g opacity={beamIntensity}>
          <circle cx={x} cy={y} r="11" fill="#9eeaff" opacity=".21" />
          <circle cx={x} cy={y} r="4" fill="#ddfaff" />
        </g>}
        {[0, 1, 2, 3, 4].map(i => <rect key={i} x={498 + i * 7} y={201 - i * 4} width="4" height={5 + i * 4}
          fill={i < (progress > .90 ? 1 : 0) ? '#95eafa' : '#364d63'} />)}
      </svg>
    </section>
  </>
}

export function RadioReceiver({ seconds, clean }: { seconds: number; clean: boolean }) {
  const active = seconds >= radioStart[1] ? 1 : 0
  const during = seconds >= radioStart[active] && seconds < radioStart[active] + 3.24
  const traceId = useId()
  return <div className="cin-radio-scene">
    <div className="cin-radio-case">
      <div className="cin-radio-hardware" aria-hidden="true"><span /><span /><span /></div>
      <div className="cin-radio-screen">
        <div className="cin-instrument-heading"><strong>Ground HF receiver</strong><span>Simulated strong-flare scenario</span></div>
        <div className="cin-radio-readout"><span>14.250 <small>MHz</small></span><span>USB</span></div>
        <div className="cin-waveforms">
          {trace.map((samples, idx) => {
            const heard = range(seconds, radioStart[idx], radioStart[idx] + 4)
            const path = samples.map((value, sample) => {
              const amp = Math.min(23, value * 125)
              const x = 7 + sample * 2.87
              return `M${x} ${27 - amp}v${amp * 2}`
            }).join(' ')
            const color = idx === 0 ? '#91e4c5' : '#e4bd7c'
            return <div className="cin-waveform" key={idx} data-active={active === idx}>
              <div><strong>{idx === 0 ? 'Typical reception' : 'During a strong flare'}</strong><span>{idx === 0 ? 'Clear' : 'Weak against noise'}</span></div>
              <svg viewBox="0 0 286 54" role="img" aria-label={idx === 0 ? 'Clear transmission with a strong voice trace' : 'Attenuated transmission close to the noise floor'}>
                <defs><clipPath id={traceId + idx}><rect x="0" y="0" width={9 + heard * 274} height="54" /></clipPath></defs>
                <path d="M7 27H280 M75 6V49 M144 6V49 M211 6V49" className="cin-graph-grid" />
                <path d={path} stroke={color} opacity=".23" strokeWidth="1" />
                <path d={path} stroke={color} strokeWidth="1.3" clipPath={`url(#${traceId + idx})`} />
                {heard > 0 && heard < 1 && <path d={`M${7 + heard * 274} 5V49`} stroke="#f1fdfa" />}
              </svg>
            </div>
          })}
        </div>
        {!clean && <p className="cin-radio-transcript">{during ? `“${radioPhrase}”` : seconds < radioStart[0] ? 'Listening for Station Delta…' : 'Same transmission · two reception conditions'}</p>}
      </div>
      <div className="cin-radio-hardware cin-radio-knobs" aria-hidden="true"><span /><span /></div>
    </div>
  </div>
}
