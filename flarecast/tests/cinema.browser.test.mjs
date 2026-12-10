import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { chromium } from 'playwright'

const scalesUrl = 'https://services.swpc.noaa.gov/products/noaa-scales.json'
const alertsUrl = 'https://services.swpc.noaa.gov/products/alerts.json'
const flareUrl = 'https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json'

async function withPage(run, options = {}) {
  const html = await readFile(new URL('../dist/index.html', import.meta.url))
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname
    const audioPath = pathname.match(/^\/(?:Flarecast\/)?audio\/([^/]+)$/)
    if (audioPath) {
      const name = audioPath[1]
      if (!/^[a-z0-9-]+\.wav$/.test(name)) {
        response.writeHead(404).end()
        return
      }
      try {
        const audio = await readFile(new URL(name, new URL('../dist/audio/', import.meta.url)))
        response.writeHead(200, { 'content-type': 'audio/wav' }).end(audio)
      } catch {
        response.writeHead(404).end()
      }
      return
    }
    response.setHeader('content-type', 'text/html; charset=utf-8')
    response.end(html)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  let browser
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE })
    const context = await browser.newContext(options)
    const page = await context.newPage()
    page.setDefaultTimeout(9000)

    await page.route(scalesUrl, route => route.fulfill({ json: { '0': {
      DateStamp: '2026-12-09',
      TimeStamp: '05:27:00',
      G: { Scale: '0' },
      S: { Scale: '0' },
      R: { Scale: '0' },
    } } }))
    await page.route(alertsUrl, route => route.fulfill({ json: [] }))
    await page.route(flareUrl, route => route.fulfill({ json: [{
      begin_time: '2026-12-09T05:23:00Z',
      max_time: '2026-12-09T05:27:00Z',
      end_time: '2026-12-09T05:31:00Z',
      max_class: 'C1.6',
    }] }))

    await run(page, context, `http://127.0.0.1:${server.address().port}/`)
  } finally {
    await browser?.close()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

test('Today flare replay follows scroll, rewinds, skips to the selected measurement, and restores focus', async () => {
  await withPage(async (page, _context, url) => {
    const failures = []
    page.on('pageerror', error => failures.push(error.message))
    await page.setViewportSize({ width: 1024, height: 720 })
    await page.goto(url)
    const badge = page.getByRole('button', { name: 'Open C1.6 flare replay' })
    await badge.waitFor()
    await page.evaluate(() => window.scrollTo(0, 100))
    await page.waitForTimeout(100)
    const originalY = await page.evaluate(() => window.scrollY)
    await badge.click()

    const dialog = page.getByRole('dialog', { name: 'Illustrated flare replay' })
    await dialog.waitFor()
    const frame = '[data-experience="today"]'
    const scroller = page.locator('.cin-today-scroll')

    assert.equal(
      await page.locator(`${frame} .cin-footer, ${frame} input[type="range"]`).count(),
      0,
    )

    for (const value of [0, 22, 41.4, 45, 72, 90, 100, 90, 72, 45, 41.4, 22, 0]) {
      await scroller.evaluate((node, percent) => {
        node.scrollTop = (node.scrollHeight - node.clientHeight) * percent / 100
      }, value)
      await page.waitForFunction(percent =>
        document.querySelector('[data-experience="today"]')?.getAttribute('data-progress')
          === String(Math.round(percent)), value)
      assert.equal(await page.locator(`${frame} .cin-visor, ${frame} .cin-radio-case`).count(), 0)
    }

    await dialog.getByRole('button', { name: 'Skip to measurement' }).click()
    await page.waitForFunction(() => document.querySelector('[data-experience="today"]')?.getAttribute('data-progress') === '100')
    assert.equal(await dialog.locator('.cin-measure h2').innerText(), 'C1.6 solar flare')
    const peak = dialog.locator('.cin-measure time').first()
    assert.equal(await peak.getAttribute('datetime'), '2026-12-09T05:27:00Z')
    assert.equal(await peak.innerText(), '10:57 AM IST')
    await dialog.getByRole('button', { name: 'Observation details' }).click()
    const details = dialog.locator('#flare-details')
    await details.getByText('9 Dec 2026', { exact: true }).waitFor()
    await details.getByText('2026-12-09T05:27:00Z', { exact: true }).waitFor()
    await details.getByText('Live NOAA response', { exact: true }).waitFor()
    assert.ok(Date.parse(await details.locator('time').last().getAttribute('datetime')))

    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await page.waitForTimeout(100)
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await badge.evaluate(element => element === document.activeElement), true)
    assert.ok(Math.abs((await page.evaluate(() => window.scrollY)) - originalY) < 2)
    assert.deepEqual(failures, [])
  })
})

test('Learn chapter entry, shared cameras, playhead controls, audio toggle, and portrait reduced-motion mode', async () => {
  await withPage(async (page, _context, url) => {
    const failures = []
    const errors = []
    page.on('pageerror', error => failures.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.setViewportSize({ width: 1365, height: 900 })
    await page.goto(url + '#learn')
    const entry = page.getByRole('button', { name: /Start at Chapter 4/ })
    await entry.click()
    const dialog = page.getByRole('dialog', { name: 'Sun–Earth cinematic lesson' })
    const timeline = dialog.getByRole('slider', { name: 'Story playhead' })
    await dialog.waitFor()
    assert.equal(await timeline.inputValue(), '54')
    assert.match(await dialog.locator('.learn-cinema__chapter h2').innerText(), /What an HF radio records/)
    assert.match(await dialog.locator('.learn-cinema__chapter').innerText(), /Simulated strong-flare scenario/)

    await dialog.locator('canvas.cinematic-webgl.is-ready').waitFor({ timeout: 12_000 }).catch(() => {})
    assert.ok(await dialog.locator('canvas.cinematic-webgl.is-ready').count() || await dialog.locator('.learn-space-scene').isVisible())
    await dialog.getByRole('button', { name: 'Exterior camera' }).click()
    assert.equal(await timeline.inputValue(), '54')
    const beforePlay = Number(await timeline.inputValue())
    await dialog.getByRole('button', { name: 'Play', exact: true }).click()
    await page.waitForTimeout(400)
    assert.ok(Number(await timeline.inputValue()) > beforePlay)
    await dialog.getByRole('button', { name: 'Astronaut POV' }).click()
    assert.ok(Number(await timeline.inputValue()) >= beforePlay)

    const audioButton = dialog.getByRole('button', { name: 'Enable simulated audio' })
    if (await audioButton.isEnabled()) {
      await audioButton.click()
      assert.equal(await dialog.getByRole('button', { name: 'Disable simulated audio' }).count(), 1)
      await dialog.getByRole('button', { name: 'Exterior camera' }).click()
      assert.equal(await dialog.getByRole('button', { name: 'Disable simulated audio' }).count(), 1)
    }

    await dialog.getByRole('button', { name: 'Pause', exact: true }).click()
    const pausedAt = await timeline.inputValue()
    await page.waitForTimeout(220)
    assert.equal(await timeline.inputValue(), pausedAt)
    await dialog.getByRole('button', { name: 'Close lesson' }).click()
    await page.waitForTimeout(100)
    assert.equal(await page.getByRole('dialog').count(), 0)
    assert.equal(await entry.evaluate(element => element === document.activeElement), true)
    assert.deepEqual(failures, [])
    assert.deepEqual(errors, [])
  })

  test('Learn narrations follow each chapter and continue with the shared playhead', async () => {
    await withPage(async (page, _context, url) => {
      await page.goto(url + '#learn')
      await page.getByRole('button', { name: 'Play all chapters' }).click()
      const dialog = page.getByRole('dialog', { name: 'Flarecast orbital lesson' })
      await dialog.waitFor()
      await dialog.getByRole('button', { name: 'Hear narration' }).click()
      await dialog.getByRole('button', { name: 'Play', exact: true }).click()

      const chapterPicker = dialog.locator('#cin-chapter')
      const clips = [
        '01-solar-flare',
        '02-journey-to-earth',
        '03-earth-responds',
        '04-hf-radio',
      ]
      for (const [index, clip] of clips.entries()) {
        if (index > 0) await chapterPicker.selectOption(String(index))
        const narration = dialog.locator(`audio[src$="${clip}.wav"]`)
        await narration.waitFor()
        await page.waitForFunction(filename => {
          const audio = [...document.querySelectorAll('audio')]
            .find(element => element.getAttribute('src')?.endsWith(filename))
          return audio && !audio.paused && audio.currentTime > .1
        }, `${clip}.wav`)
        assert.equal(await dialog.locator('.cin-learn').getAttribute('data-chapter'), String(index + 1))
      }

      const timeBeforeSwitch = await page.locator('audio[src$="04-hf-radio.wav"]').evaluate(audio => audio.currentTime)
      await dialog.getByRole('button', { name: 'Exterior camera' }).click()
      const radioNarration = page.locator('audio[src$="04-hf-radio.wav"]')
      assert.equal(await dialog.locator('.cin-learn').getAttribute('data-camera'), 'exterior')
      assert.ok(await radioNarration.evaluate(audio => !audio.paused))
      assert.ok(await radioNarration.evaluate(audio => audio.currentTime >= timeBeforeSwitch))
    }, { reducedMotion: 'reduce' })
  })

  await withPage(async (page, _context, url) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(url)
    const badge = page.getByRole('button', { name: 'Open illustrated replay for NOAA flare C1.6' })
    await badge.click()
    const replay = page.getByRole('dialog', { name: 'Illustrated solar flare replay' })
    assert.equal(await replay.locator('.touch-prompt').isVisible(), true)
    await replay.getByRole('button', { name: /Close replay/ }).click()

    await page.getByRole('link', { name: 'Learn', exact: true }).click()
    const entry = page.getByRole('button', { name: /Start at Chapter 1/ })
    await entry.click()
    const lesson = page.getByRole('dialog', { name: 'Sun–Earth cinematic lesson' })
    assert.equal(await lesson.getByRole('button', { name: 'Pause', exact: true }).count(), 0)
    assert.equal(await lesson.getByRole('slider', { name: 'Story playhead' }).inputValue(), '0')
    assert.ok(await lesson.getByRole('button', { name: 'Exterior camera' }).isVisible())
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await lesson.getByRole('button', { name: 'Close lesson' }).click()
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
})

test('Illustrated Learn fallback remains usable without WebGL', async () => {
  await withPage(async (page, _context, url) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (typeof kind === 'string' && kind.startsWith('webgl')) return null
        return original.call(this, kind, ...args)
      }
    })
    await page.goto(url + '#learn')
    await page.getByRole('button', { name: /Start at Chapter 3/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Sun–Earth cinematic lesson' })
    await dialog.waitFor()
    assert.equal(await dialog.locator('.learn-space-scene').isVisible(), true)
    assert.equal(await dialog.locator('canvas.cinematic-webgl.is-ready').count(), 0)
    assert.match(await dialog.locator('.learn-cinema__chapter h2').innerText(), /How Earth responds/)
    await dialog.getByRole('button', { name: 'Close lesson' }).click()
  })
})
