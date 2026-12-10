import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import test from 'node:test'
import { chromium } from 'playwright'

const host = 'https://services.swpc.noaa.gov'
const flareFeed = host + '/json/goes/primary/xray-flares-latest.json'

async function preview(run, portrait = false, disableWebGL = false) {
  const markup = await readFile(new URL('../dist/index.html', import.meta.url))
  const server = createServer((_, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8')
    response.end(markup)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  let browser
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE,
      args: [
        '--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        ...(disableWebGL ? ['--disable-webgl'] : []),
      ],
    })
    const page = await browser.newPage({
      viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: portrait, hasTouch: portrait, deviceScaleFactor: 1, reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(16000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
      if (/Shader Error|INVALID_OPERATION: .*program/i.test(message.text())) errors.push(message.text())
    })
    await page.route(host + '/products/**', route => route.fulfill({ status: 503 }))
    await run(page, `http://127.0.0.1:${server.address().port}`)
    assert.deepEqual(errors, [])
  } finally {
    await browser?.close()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

async function seek(page, slider, value, frame, attribute, expected) {
  await page.getByRole('slider', { name: slider }).fill(String(value))
  await page.waitForFunction(({ frame, attribute, expected }) =>
    document.querySelector(frame)?.getAttribute(attribute) === expected, { frame, attribute, expected })
}

test('Historical Storm Replay shows the extension and NOAA evidence in IST', async () => {
  await preview(async (page, url) => {
    const urls = []
    page.on('request', request => {
      if (request.url().startsWith(host + '/')) urls.push(request.url())
    })

    await page.goto(url + '#storm-replay')
    const main = page.locator('main.replay-story')
    await main.getByText('Historical replay · Gannon storm, May 2024', { exact: true }).waitFor()
    await main.getByText('All checkpoints', { exact: true }).click()
    const checkpoint = main.getByLabel('Replay checkpoint')
    const published = main.getByRole('region', { name: 'What had NOAA published by this moment?' })
    await checkpoint.selectOption('2024-05-10T17:44Z')
    assert.equal(await published.getByRole('article').count(), 2)
    await checkpoint.selectOption('2024-05-11T00:00Z')

    assert.match(await main.locator('.evidence-clock').innerText(), /11:09 PM IST[\s\S]*11:14 PM IST/)
    assert.match(await main.innerText(), /original period ended at 11 May 2024, 5:29 AM IST/)
    assert.match(await main.innerText(), /extension remains active through 11 May 2024, 5:30 PM IST/)

    assert.ok(urls.length > 0)
    assert.ok(urls.every(url =>
      url === 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'
    ))
  })
})

for (const portrait of [false, true]) {
  test(`Learn → Today → Learn keeps both renderers independent in ${portrait ? 'portrait' : 'desktop'}`, async () => {
    await preview(async (page, url) => {
      let failFeed = false
      await page.route(flareFeed, route => failFeed ? route.fulfill({ status: 503 }) : route.fulfill({
        json: [{ max_class: 'M2.4', end_time: '2026-12-09T19:32:00Z', max_time: '2026-12-09T19:30:00Z' }],
      }))
      await page.goto(url)
      const renderer = page.locator('.cin-visual[data-renderer="webgl"]')
      await page.getByText('Historical replay · Gannon storm, May 2024', { exact: true }).waitFor()
      await page.getByRole('link', { name: 'Learn' }).click()
      await page.getByRole('button', { name: 'Play all chapters' }).click()
      await renderer.waitFor()
      for (const [index, local] of [[0, 9.5], [1, 11], [2, 12.5], [3, 10]]) {
        await page.getByLabel('Chapter', { exact: true }).selectOption(String(index))
        await seek(page, 'Chapter playhead', local, '.cin-learn', 'data-playhead', local.toFixed(2))
        await page.getByRole('button', { name: 'Helmet POV' }).click()
        await page.getByRole('button', { name: 'Exterior camera' }).click()
        assert.equal(await page.locator('.cin-learn').getAttribute('data-playhead'), local.toFixed(2))
        assert.equal(await page.locator('.cin-learn').getAttribute('data-playing'), 'false')
      }
      await page.keyboard.press('Escape')
      await page.getByRole('link', { name: 'Today' }).click()
      const badge = page.getByRole('button', { name: 'Open M2.4 flare replay' })
      await badge.click()
      await renderer.waitFor()
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      const frame = '[data-experience="today"]'
      for (const value of [0, 40, 75, 100, 75, 40, 0]) {
        await seek(page, 'Journey progress', value, frame, 'data-progress', String(value))
        assert.equal(await page.locator(frame + ' .cin-visor, ' + frame + ' .cin-radio-case').count(), 0)
      }
      if (!portrait) {
        await page.mouse.move(700, 345)
        await page.mouse.wheel(0, 610)
        await page.waitForFunction(() => Number(document.querySelector('[data-experience="today"]')?.getAttribute('data-progress')) > 0)
        await page.mouse.wheel(0, -1200)
        await page.waitForFunction(() => document.querySelector('[data-experience="today"]')?.getAttribute('data-progress') === '0')
      }
      await page.getByRole('button', { name: 'Skip to measurement' }).click()
      await page.getByRole('button', { name: 'Observation details' }).click()
      const details = page.locator('#flare-details')
      await details.getByText('10 Dec 2026', { exact: true }).waitFor()
      await details.getByText('2026-12-09T19:30:00Z', { exact: true }).waitFor()
      await details.getByText('Live NOAA response', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Back to Today' }).click()
      assert.equal(await badge.evaluate(node => document.activeElement === node), true)
      assert.equal(await page.locator('html').evaluate(node => node.style.overflow), '')

      await page.getByRole('link', { name: 'Learn' }).click()
      await page.getByRole('button', { name: 'How a flare begins' }).click()
      await renderer.waitFor()
      await page.getByRole('button', { name: 'Exterior camera' }).click()
      await page.getByRole('button', { name: 'Helmet POV' }).click()
      await page.keyboard.press('Escape')
      failFeed = true
      await page.getByRole('link', { name: 'Today' }).click()
      await page.getByText('· Cached', { exact: false }).waitFor()
      await badge.click()
      await page.getByRole('button', { name: 'Skip to measurement' }).click()
      await page.getByRole('button', { name: 'Observation details' }).click()
      await details.getByText('Cached NOAA response', { exact: true }).waitFor()
    }, portrait)
  })
}

test('the sample record and both illustrated fallback camera views work without WebGL', async () => {
  await preview(async (page, url) => {
    await page.route(flareFeed, route => route.fulfill({ status: 503 }))
    await page.goto(url)
    await page.getByRole('button', { name: 'Open C1.6 flare replay' }).click()
    const still = page.locator('.cin-visual[data-renderer="still"]')
    await still.waitFor()
    await page.getByRole('button', { name: 'Skip to measurement' }).click()
    await page.getByRole('button', { name: 'Observation details' }).click()
    await page.locator('#flare-details').getByText('Sample observation', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'Learn' }).click()
    await page.getByRole('button', { name: 'How a flare begins' }).click()
    await still.waitFor()
    const image = still.locator('.cin-still-orbit img')
    await image.evaluate(element => element.decode())
    const eye = await image.getAttribute('src')
    await page.getByRole('button', { name: 'Exterior camera' }).click()
    await image.evaluate(element => element.decode())
    assert.notEqual(await image.getAttribute('src'), eye)
    assert.ok(await image.evaluate(element => element.naturalWidth > 0))
  }, true, true)
})
