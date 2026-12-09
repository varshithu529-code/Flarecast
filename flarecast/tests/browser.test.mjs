import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'

test('Replay advances by evidence, retains exact checkpoints, and rewinds classroom disclosures', async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE })
  try {
    const baseUrl = process.env.FLARECAST_BASE_URL
    const entry = new URL(
      '#storm-replay',
      baseUrl || new URL('../dist/index.html', import.meta.url),
    )

    const page = await browser.newPage({
      offline: !baseUrl,
      viewport: { width: 320, height: 740 },
      reducedMotion: 'reduce',
    })

    const urls = []
    page.on('request', request => {
      const url = new URL(request.url())
      if (url.protocol === 'https:' && url.origin !== entry.origin) {
        urls.push(request.url())
      }
    })

    await page.goto(entry.href)
    await page.getByRole('heading', { name: 'Storm Replay', exact: true })
      .waitFor({ state: 'visible' })
    await page.context().setOffline(true)

    const navigation = page.getByRole('navigation', { name: 'Flarecast' })
    await navigation.getByRole('link', { name: 'Learn', exact: true }).press('Enter')
    await page.getByRole('heading', { name: 'From the Sun to Earth', exact: true })
      .waitFor({ state: 'visible' })
    await navigation.getByRole('link', { name: 'Replay', exact: true }).press('Enter')
    await page.getByRole('heading', { name: 'Storm Replay', exact: true })
      .waitFor({ state: 'visible' })
    assert.equal(new URL(page.url()).hash, '#storm-replay')

    const main = page.locator('main')
    const next = page.getByRole('button', { name: 'Next update' })
    const previous = page.getByRole('button', { name: 'Previous update' })
    const time = () => main.locator('.publication-context time').getAttribute('datetime')
    const openSources = () => main.locator('.bulletin details[open]').count()

    assert.equal(await time(), '2024-05-10T17:15Z')
    assert.equal(await main.locator('article').count(), 0)
    await page.getByRole('checkbox', { name: 'Classroom mode' }).check()
    await next.press('Enter')
    assert.equal(await time(), '2024-05-10T17:16Z')
    assert.match(await main.innerText(), /G3 or greater was expected/)
    assert.ok(await page.getByRole('button', { name: 'Reveal answer' }).isDisabled())
    await page.getByRole('radio', { name: 'NOAA expects G3 or greater.' }).press('Space')
    await page.getByRole('button', { name: 'Reveal answer' }).press('Enter')
    await page.getByText('Correct.', { exact: true }).waitFor()

    await next.press('Enter')
    assert.equal(await time(), '2024-05-10T17:44Z')
    assert.match(await main.locator('.evidence-clock').innerText(), /17:39 UTC[\s\S]*17:44 UTC/)
    await page.getByText('All checkpoints', { exact: true }).press('Enter')
    const checkpoints = page.getByLabel('Replay checkpoint')
    assert.equal(await checkpoints.locator('option').count(), 7)
    await checkpoints.selectOption('2024-05-10T17:43Z')
    assert.doesNotMatch(await main.locator('.story-panel h2').innerText(), /G4/)
    assert.equal(await main.getByRole('article', { name: 'Alert', exact: true }).count(), 0)

    await next.press('Enter')
    await main.getByRole('article', { name: 'Alert', exact: true }).locator('summary').press('Enter')
    assert.equal(await openSources(), 1)
    await next.press('Enter')
    assert.equal(await time(), '2024-05-10T23:48Z')
    await next.press('Enter')
    assert.equal(await time(), '2024-05-11T00:00Z')
    assert.match(await main.innerText(), /original period ended at 23:59 UTC/)
    assert.match(await main.innerText(), /extension remains active through 2024-05-11 12:00 UTC/)

    for (let count = 0; count < 4; count += 1) await previous.press('Enter')
    assert.equal(await time(), '2024-05-10T17:15Z')
    assert.equal(await main.locator('article, blockquote').count(), 0)
    assert.equal(await page.getByText('Correct.', { exact: true }).count(), 0)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)

    await page.getByRole('link', { name: 'Learn', exact: true }).press('Enter')
    await page.getByRole('button', { name: 'Geomagnetic storms and technology' }).press('Enter')
    await page.getByText(/increase drag on low-orbit satellites/).waitFor()
    assert.equal(await page.locator('.travel').evaluate(el => getComputedStyle(el, '::before').animationName), 'none')
    assert.equal(await page.getByRole('region', { name: 'Compare two geomagnetic storms' }).getByRole('article').count(), 2)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
    assert.deepEqual(urls, [])
  } finally {
    await browser.close()
  }
})