export function CinemaCredits({ orbital = false }: { orbital?: boolean }) {
  return <div className="cin-art-credits">
    <p>Cinematic Sun and Earth textures by <a href="https://www.solarsystemscope.com/textures/">Solar System Scope / INOVE</a>,
      under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Adapted for the illustrated scenes.</p>
    {orbital && <p>Spacecraft and suit models from NASA.
      {' '}<a href="https://science.nasa.gov/3d-resources/extravehicular-mobility-unit/">Spacesuit</a>
      {' · '}<a href="https://science.nasa.gov/3d-resources/international-space-station-iss-a/">ISS</a>
      {' · '}<a href="https://www.goes-r.gov/3dModelAR/">GOES-R</a>
      {' · '}<a href="https://www.nasa.gov/nasa-brand-center/images-and-media/">NASA media guidelines</a>.
      Adapted models with an illustrated worksite. Radio voice synthesized with CMU Flite.</p>}
  </div>
}
