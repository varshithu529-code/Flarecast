# Flarecast

Flarecast helps students and curious readers explore space weather, follow what NOAA reported, and hear how a solar flare can affect radio reception.

**[Open the live demo](https://varshithu529-code.github.io/Flarecast/#today)**

A flare class or storm bulletin is easy to look up. Understanding what instruments measured, what forecasters expected, and what a bulletin says about technology takes context. Flarecast brings the observations, original bulletins, and illustrated explanations together.

## Try it in 60 seconds

1. **Today → Replay flare.** Open the latest reported flare and scroll from the Sun to Earth. Scroll backward to retrace the sequence, or choose **Skip to measurement**. The ending shows the selected flare’s reported class and peak time in IST, or its end time when NOAA supplies no peak. The class changes with the feed. The astronaut appears only in Learn.
2. **Replay → Historical replay.** Choose **Next update** to see which NOAA bulletins had been published at each checkpoint in the May 2024 Gannon storm. Switch to **Recent activity** for up to 24 hours of three-hour planetary Kp readings. Kp summarizes how disturbed Earth’s magnetic field is on a scale from 0 to 9.
3. **Learn → What an HF radio records.** Select **Hear radio audio** to compare the same transmission under two simulated reception conditions. **Play all chapters** and **Hear narration** cover flare formation, radiation reaching Earth, the atmosphere’s response, and HF reception. **Helmet POV** and **Exterior camera** share the chapter playhead.

## Data and design choices

**Today** separates timestamped observations from issued bulletins and labels cached, snapshot, or sample data when a feed is unavailable. For GPS, HF radio, satellites, and power, it quotes matching passages from the selected bulletin’s **Potential Impacts** section. If the bulletin gives no relevant impact, the app says **No impact stated**. General explanations in Learn give those effects context.

**Historical replay** distinguishes a warning’s forecast window, a measured threshold crossing, and an alert’s issue time. Evidence enters the walkthrough at NOAA’s recorded issue time, so a visitor stepping through the warning sees only what had been published by that checkpoint. **Recent activity** leaves missing Kp readings as gaps. Today’s flare journey and Learn’s HF comparison are illustrations. The recorded flare class and timestamp come from the selected NOAA record.

**Data sources** · [NOAA scales](https://services.swpc.noaa.gov/products/noaa-scales.json) · [SWPC bulletins](https://services.swpc.noaa.gov/products/alerts.json) · [GOES X-ray flare records](https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json) · [Planetary Kp](https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json) · [May 2024 issue archive](flarecast/source/NOAA-SWPC-PRF-2541.pdf)

## Implementation and local setup

React, TypeScript, and Vite serve the interface. Three.js handles the WebGL scenes, with illustrated fallbacks. [Domain rules](flarecast/src/domain/), [application logic](flarecast/src/application/), [NOAA adapters](flarecast/src/data/noaa/), and [cinematic components](flarecast/src/ui/cinema/) separate data handling from presentation.

Use **Node.js 22.12 or later**. From the repository root, enter the inner `flarecast` directory containing the app’s [package.json](flarecast/package.json).

```sh
cd flarecast
npm ci
npm run dev
```

Run the following in that same directory to test and preview the production build.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

[GitHub Actions](.github/workflows/deploy.yml) builds the app on pushes to `main` and publishes `flarecast/dist` to GitHub Pages. Vite copies the [four narration WAVs](flarecast/public/audio/) to `dist/audio/`. The built page loads them as relative static assets. Normal playback runs in the browser without a backend or API key.

## Verification

| Parameter | What Flarecast implements or verifies | Where to check |
| --- | --- | --- |
| Code Quality | Replay state is derived from timestamped records, with publication and forecast validity handled separately. | [Replay logic](flarecast/src/application/replay.ts), [domain rules](flarecast/src/domain/) |
| Security | Public NOAA requests omit credentials. Responses are parsed before display, and playback uses bundled audio. | [Feed adapter](flarecast/src/data/noaa/feeds.ts), [audio paths](flarecast/src/ui/cinema/assets.ts) |
| Efficiency | The flare journey renders from scroll position. Narration uses `preload="none"`. | [Today replay](flarecast/src/ui/cinema/TodayReplay.tsx), [Learn playback](flarecast/src/ui/cinema/LearnCinema.tsx) |
| Testing | The build and six default unit tests passed, including publication gating, rewind, and IST date rollover. A focused browser check played all four narrations and verified playback across a camera switch. | [Unit tests](flarecast/tests/replay.test.ts), [browser tests](flarecast/tests/) |
| Accessibility | Keyboard replay controls, focus restoration, reduced-motion stills, and captions accompany the visual and audio experience. | [Replay controls](flarecast/src/ui/cinema/TodayReplay.tsx), [dialog](flarecast/src/ui/cinema/CinemaDialog.tsx) |
| Problem Statement Alignment | Visitors can distinguish a forecast from an observation, check when evidence became public, and explore why a flare can weaken HF reception. | [Historical replay](flarecast/src/ui/StormReplay.tsx), [Learn](flarecast/src/ui/Learn.tsx) |

The full browser suite returned **five passes, five failures, and one opt-in live-feed skip**. The failures were at outdated UI locators or a UTC display assertion. All four deployed narration URLs returned valid WAV headers.

## Sources and credits

NOAA SWPC supplies the observations and bulletins. The [cinematic credits](flarecast/src/ui/cinema/CREDITS.md) document Solar System Scope / INOVE textures under CC BY 4.0, NASA imagery and spacesuit and spacecraft models under NASA media guidelines, and CMU Flite for the simulated radio voice. The [chapter narration](flarecast/public/audio/) ships separately from the radio simulation. Inter is bundled under the [SIL Open Font License](flarecast/src/assets/Inter-OFL.txt).
