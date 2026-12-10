# Flarecast · Storm Replay

A one-screen React, Vite and TypeScript replay of selected NOAA SWPC bulletins from 10–11 May 2024.

## Open the demo

Extract the ZIP and open **dist/index.html** in a browser. This production build is a single HTML file and works offline. **Read original** displays the saved wording excerpts inside the demo. Its external links require an internet connection and the archives may contain later records.

To run the source with Node.js 22.12 or later:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to regenerate the standalone demo.
To preview the production build locally, run `npm run build` and then:

```sh
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

This serves the built `dist` files locally; it does not deploy them to a hosting provider.

## Architecture

| Directory | Responsibility |
| --- | --- |
| `src/domain` | Bulletin types and UTC time rules |
| `src/application` | Reconstruct the visible bulletin and conclusion inputs at the selected time |
| `src/data` | Saved source excerpts, provenance and replay checkpoints |
| `src/ui` | Render a snapshot and provide keyboard-accessible navigation |
| `tests` | Acceptance tests and offline Chromium verification |

Today’s flare badge opens a scroll-driven replay of the exact selected NOAA GOES X-ray record. It shows the reported class and peak (or end when no peak is reported); the scene does not invent an event light curve, active-region location, or spacecraft identification. The Sun–Earth and spacecraft imagery is illustrative.

Learn’s four chapters share one on-demand Three.js scene and playhead. Astronaut POV and exterior camera are two views of that scene. Chapter instrument readings, the ground HF comparison, and the optional synthesized radio tone are simulations, independent of Today’s selected flare. If WebGL or its assets are unavailable, the accessible SVG illustrations remain available. Reduced-motion mode opens on a still frame and keeps chapter navigation enabled.

Space-weather times are formatted with the explicit `Asia/Kolkata` timezone. UTC instants remain available in source-time disclosures so they can be checked against NOAA.

Replay uses official issue minutes as publication timestamps. Actual public delivery times are unavailable. Forecasts remain historical evidence after their windows end. At minute resolution, the stated end minute is included in the window. Observations and extensions each have their own publication gate. An observation’s recorded threshold time does not imply the storm’s onset, peak, end, or actual effects on technology.

The source data covers three records, so other NOAA products from this storm are outside the replay. The full NOAA weekly issue archive is included in `source/NOAA-SWPC-PRF-2541.pdf`. Each record also links to its wording source.

## Verification commands

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

To use an existing Chromium binary, set `CHROMIUM_EXECUTABLE` before running the browser test.
