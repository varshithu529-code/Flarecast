import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright'

const scalesUrl = 'https://services.swpc.noaa.gov/products/noaa-scales.json'
const alertsUrl = 'https://services.swpc.noaa.gov/products/alerts.json'
const snapshot = JSON.parse(await readFile(new URL('../src/data/noaa/snapshot.json', import.meta.url), 'utf8'))

async function withToday(run, mobile = false, proxyServer) {
  const html = await readFile(new URL('../dist/index.html', import.meta.url))
  const app = createServer((_req, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8')
    response.end(html)
  })
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')

  let browser
  try {
    const executablePath = process.env.CHROMIUM_EXECUTABLE
    browser = await chromium.launch({
      executablePath,
      proxy: proxyServer ? { server: proxyServer, bypass: '127.0.0.1,localhost' } : undefined,
      args: executablePath ? ['--disable-dev-shm-usage', '--no-sandbox'] : [],
    })
    const context = await browser.newContext(mobile ? {
      viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true,
    } : {})
    const page = await context.newPage()
    page.setDefaultTimeout(9000)

    const failures = []
    page.on('pageerror', error => failures.push(error.message))
    await run(page, `http://127.0.0.1:${app.address().port}/`)
    assert.deepEqual(failures, [])
  } finally {
    await browser?.close()
    app.closeAllConnections()
    await new Promise(resolve => app.close(resolve))
  }
}

test('Today uses a dated fallback, supports topic and timeline selection, and links to Replay', async () => {
  await withToday(async (page, url) => {
    await page.route(scalesUrl, route => route.fulfill({ status: 503 }))
    await page.route(alertsUrl, route => route.abort())
    await page.goto(url)

    const observation = page.getByRole('region', { name: 'Latest observation' })
    const issued = page.getByRole('region', { name: 'Latest issued bulletin' })
    await observation.getByText('Live feed unavailable').waitFor()
    await issued.getByText('Live feed unavailable').waitFor()

    assert.match(await observation.innerText(), /dated snapshot.*7 Dec 2026/s)
    assert.match(await observation.innerText(), /Snapshot · Space weather is quiet on NOAA’s scales/)
    assert.match(await issued.innerText(), /Issued.*7 Dec 2026.*UTC/s)
    assert.equal(await page.getByRole('link', { name: 'Today' }).getAttribute('aria-current'), 'page')

    const impacts = page.getByRole('region', { name: 'What could this bulletin affect?' })
    await impacts.getByRole('button', { name: /^Satellites/ }).press('Enter')
    assert.match(await impacts.innerText(), /does not state an impact on satellites/i)

    const headline = await observation.getByRole('heading', { level: 3 }).innerText()
    const timeline = page.getByRole('region', { name: 'Recent activity' })
    await timeline.getByRole('button', { name: /^WARNING/ }).first().press('Enter')
    await impacts.getByRole('button', { name: /^Power/ }).press('Enter')
    assert.match(await impacts.locator('blockquote').innerText(), /Weak power grid fluctuations can occur/)
    assert.match(await impacts.innerText(), /Geographic qualifier.*poleward of 65 degrees/)
    assert.equal(await observation.getByRole('heading', { level: 3 }).innerText(), headline)
    await impacts.getByText('Read source wording').press('Enter')
    assert.match(await impacts.locator('pre').innerText(), /Potential Impacts:.*\nInduced Currents/s)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)

    await page.getByRole('link', { name: 'Replay' }).click()
    await page.getByRole('heading', { name: 'Storm Replay', exact: true }).waitFor()
    await page.goBack()
    await page.getByRole('heading', { name: 'Today', exact: true }).waitFor()
  }, true)
})

test('Unavailable observations stay distinct from quiet readings or a failed bulletin feed', async () => {
  await withToday(async (page, url) => {
    const row = { ...snapshot.scales['0'], G: null, S: null, R: null }
    const now = new Date().toISOString()
    row.DateStamp = now.slice(0, 10)
    row.TimeStamp = now.slice(11, 19)

    await page.route(scalesUrl, route => route.fulfill({ json: { 0: row } }))
    await page.route(alertsUrl, route => route.fulfill({ json: [] }))
    await page.goto(url)

    await page.getByRole('heading', { name: 'Observation unavailable' }).waitFor()
    assert.equal(await page.getByText('Space weather is quiet on NOAA’s scales').count(), 0)
    assert.equal(await page.getByText('Live feed unavailable').count(), 0)
    await page.getByText('NOAA returned no recent bulletins.').waitFor()
  })
})

test('Preferences persist, suppress duplicate observations, and rearm after a lower reading', async () => {
  await withToday(async (page, url) => {
    let reportedAt = Date.now() - 120_000
    let level = 4
    let scalesFailed = false

    await page.route(scalesUrl, route => {
      const utc = new Date(reportedAt).toISOString()
      return scalesFailed ? route.fulfill({ status: 503 }) : route.fulfill({ json: { 0: {
        DateStamp: utc.slice(0, 10),
        TimeStamp: utc.slice(11, 19),
        G: { Scale: level },
        S: { Scale: 0 },
        R: { Scale: 0 },
      } } })
    })
    await page.route(alertsUrl, route => route.fulfill({ json: snapshot.alerts }))
    await page.goto(url)

    await page.getByText('In-app alert preferences', { exact: true }).press('Enter')
    await page.getByLabel('Minimum level').selectOption('4')
    await page.getByRole('checkbox', { name: 'Enable in-app alerts' }).check()

    const notice = page.getByText(/First matching report/)
    const observation = page.getByRole('region', { name: 'Latest observation' })
    await notice.waitFor()
    const initialAt = await notice.locator('time').first().getAttribute('datetime')

    async function refresh() {
      const completed = page.waitForResponse(scalesUrl)
      await page.getByRole('button', { name: 'Refresh feeds' }).click()
      await completed
    }

    reportedAt += 1000
    await refresh()
    assert.equal(await notice.locator('time').first().getAttribute('datetime'), initialAt)
    await page.reload()
    await notice.waitFor()
    assert.equal(await notice.locator('time').first().getAttribute('datetime'), initialAt)
    await page.getByText('In-app alert preferences', { exact: true }).press('Enter')
    assert.equal(await page.getByLabel('Minimum level').inputValue(), '4')

    scalesFailed = true
    await refresh()
    await observation.getByText('Live feed unavailable').waitFor()
    await notice.waitFor({ state: 'hidden' })
    const issued = page.getByRole('region', { name: 'Latest issued bulletin' })
    assert.equal(await issued.getByText('Live feed unavailable').count(), 0)

    scalesFailed = false
    reportedAt += 1000
    level = 0
    await refresh()
    await observation.getByText('Space weather is quiet on NOAA’s scales').waitFor()

    reportedAt += 1000
    level = 4
    await refresh()
    await notice.waitFor()
    assert.notEqual(await notice.locator('time').first().getAttribute('datetime'), initialAt)
  })
})

test('Today renders a real response from both NOAA feeds', {
  skip: !process.env.RUN_LIVE_NOAA,
}, async () => {
  async function withToday(run, mobile = false, proxyServer) {
    const baseUrl = process.env.FLARECAST_BASE_URL
    let app

    if (!baseUrl) {
      const html = await readFile(new URL('../dist/index.html', import.meta.url))
      app = createServer((_req, response) => {
        response.setHeader('content-type', 'text/html; charset=utf-8')
        response.end(html)
      })
      app.listen(0, '127.0.0.1')
      await once(app, 'listening')
    }

    let browser
    try {
      const executablePath = process.env.CHROMIUM_EXECUTABLE
      browser = await chromium.launch({
        executablePath,
        proxy: proxyServer
          ? { server: proxyServer, bypass: '127.0.0.1,localhost' }
          : undefined,
        args: executablePath ? ['--disable-dev-shm-usage', '--no-sandbox'] : [],
      })

      const context = await browser.newContext(mobile ? {
        viewport: { width: 320, height: 760 },
        isMobile: true,
        hasTouch: true,
      } : {})
      const page = await context.newPage()
      page.setDefaultTimeout(9000)

      const failures = []
      page.on('pageerror', error => failures.push(error.message))
      await run(page, baseUrl || `http://127.0.0.1:${app.address().port}/`)
      assert.deepEqual(failures, [])
    } finally {
      await browser?.close()
      if (app) {
        app.closeAllConnections()
        await new Promise(resolve => app.close(resolve))
      }
    }
  }

  await withToday(async (page, url) => {
    const responseFor = endpoint => page.waitForResponse(
      response => response.url() === endpoint && response.ok(),
      { timeout: 14000 },
    )
    const observation = responseFor(scalesUrl)
    const bulletins = responseFor(alertsUrl)
    await page.goto(url)
    const [scalesResponse, alertsResponse] = await Promise.all([observation, bulletins])

    const scaleRows = await scalesResponse.json()
    const alertRows = await alertsResponse.json()
    const observed = page.getByRole('region', { name: 'Latest observation' })
    const issued = page.getByRole('region', { name: 'Latest issued bulletin' })

    await observed.locator('.reported time').waitFor()
    await issued.locator('.reported time').first().waitFor()
    assert.equal(
      await observed.locator('.reported time').getAttribute('datetime'),
      `${scaleRows['0'].DateStamp}T${scaleRows['0'].TimeStamp}Z`,
    )
    const newest = alertRows.map(row => row.issue_datetime).sort().at(-1)
    assert.equal(
      await issued.locator('.reported time').first().getAttribute('datetime'),
      newest.replace(' ', 'T') + 'Z',
    )
    assert.match(await issued.locator('.age').first().innerText(), /ago/)
    assert.ok(await page.getByRole('region', { name: 'Recent activity' }).getByRole('button').count() > 0)
    assert.equal(await page.getByText('Showing a dated snapshot').count(), 0)
  }, false, process.env.CHROMIUM_NOAA_PROXY)
})