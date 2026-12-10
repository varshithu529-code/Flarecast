// Inline binary resources preserve Flarecast’s existing standalone HTML build.
export const art = {
  solar: new URL('../../assets/cinema/sun-surface.webp', import.meta.url).href,
  earth: new URL('../../assets/cinema/earth-day.webp', import.meta.url).href,
  clouds: new URL('../../assets/cinema/earth-clouds.webp', import.meta.url).href,
  suit: new URL('../../assets/cinema/emu.glb', import.meta.url).href,
  satellite: new URL('../../assets/cinema/goes.glb', import.meta.url).href,
  station: new URL('../../assets/cinema/iss.glb', import.meta.url).href,
  radio: new URL('../../assets/cinema/radio-comparison.mp3', import.meta.url).href,
  narration: [
    '01-solar-flare',
    '02-journey-to-earth',
    '03-earth-responds',
    '04-hf-radio',
  ].map(name => `${import.meta.env.BASE_URL}audio/${name}.wav`),
}
