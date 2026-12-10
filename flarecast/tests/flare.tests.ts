import assert from 'node:assert/strict'
import test from 'node:test'
import { inIndia, newestCompletedFlare } from '../src/domain/flare.ts'

test('a NOAA peak crosses midnight in India while retaining the original UTC instant', () => {
  const peak = '2026-12-09T19:30:00Z'
  const flare = newestCompletedFlare([{ max_class: 'M2.4', end_time: '2026-12-09T19:32:00Z', max_time: peak }])
  assert.equal(flare?.peak, peak)
  assert.deepEqual(inIndia(peak), { date: '10 Dec 2026', time: '1:00 AM IST' })
})

test('the latest completed flare is selected independently of feed ordering', () => {
  const flare = newestCompletedFlare([
    { max_class: 'X1.1', end_time: null, max_time: '2026-12-10T01:00:00Z' },
    { max_class: 'C1.1', end_time: '2026-12-09T09:05:00Z', max_time: '2026-12-09T09:01:00Z' },
    { max_class: 'M2.7', end_time: '2026-12-09T10:05:00Z', max_time: '2026-12-09T10:07:00Z' },
  ])
  assert.deepEqual(flare, { className: 'M2.7', end: '2026-12-09T10:05:00Z', peak: null })
})
