export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const mix = (a: number, b: number, amount: number) => a + (b - a) * amount
export const range = (x: number, a: number, b: number) => clamp((x - a) / (b - a))
export const ease = (x: number) => x * x * (3 - 2 * x)
export const between = (x: number, a: number, b: number) => ease(range(x, a, b))
export const fade = (x: number, a: number, b: number, c: number, d: number) =>
  between(x, a, b) * (1 - between(x, c, d))

export function keyframes(progress: number, frames: ReadonlyArray<readonly [number, number]>) {
  for (let index = 1; index < frames.length; index++) {
    const [end, value] = frames[index]
    if (progress <= end) {
      const [start, previous] = frames[index - 1]
      return mix(previous, value, between(progress, start, end))
    }
  }
  return frames[frames.length - 1][1]
}

export const chapters = [
  { name: 'How a flare begins', short: 'Flare begins', seconds: 15,
    detail: 'Solar active regions contain strong magnetic fields. As the field reorganizes, energy is released. The bright patch marks hot plasma near the site of the flare. The loops illustrate the changing field.' },
  { name: 'How radiation reaches Earth', short: 'Radiation arrives', seconds: 15,
    detail: 'The moving band represents a pulse of electromagnetic radiation. It takes about eight minutes to reach Earth. The X-Ray Sensor (XRS) aboard a NOAA GOES spacecraft measures the rise in soft X-ray flux. The overview compresses time and distance.' },
  { name: 'How Earth responds', short: 'Earth responds', seconds: 16,
    detail: 'X-rays increase ionization in the sunlit D region, around 60–90 km up. Collisions there absorb some of the HF signal on both passages through the region. The upper ionosphere can refract the signal back toward the ground. Layer heights and the radio path are exaggerated.' },
  { name: 'What an HF radio records', short: 'HF reception', seconds: 16,
    detail: 'Both passes use the same recorded phrase and receiver noise track. The second pass attenuates and filters the voice to demonstrate weak HF reception during a simulated strong flare.' },
] as const

export const radioPhrase = 'Station Delta, radio check. How do you read?'
export const radioStart = [2, 8.5] as const
