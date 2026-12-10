import assert from 'node:assert/strict'
import test from 'node:test'
import { getReplaySnapshot } from '../src/application/replay.ts'
import { may2024Records, replaySteps } from '../src/data/may-2024.ts'
import { formatIST, formatUTC } from '../src/domain/time.ts'

const [warning, alert, extension] = may2024Records
const snapshot = (at: Parameters<typeof getReplaySnapshot>[1]) => getReplaySnapshot(may2024Records, at)

test('1. Publication gates the warning, even within its forecast window', () => {
  assert.deepEqual(snapshot('2024-05-10T17:15Z').published, [])
  const issued = snapshot('2024-05-10T17:16Z')
  assert.deepEqual(issued.published, [warning])
  assert.deepEqual(issued.warnings[0]?.original.validity, {
    from: '2024-05-10T17:15Z',
    to: '2024-05-10T23:59Z',
  })
  assert.equal(issued.warnings[0]?.original.predictedScale, 'G3 or greater')
  assert.equal(issued.warnings[0]?.original.observedAt, null)
  assert.equal(issued.warnings[0]?.original.observedScale, null)
  assert.equal(issued.warnings[0]?.status, 'in-effect')
  assert.deepEqual(issued.observations, [])
})

test('2. An observation appears at issue time and retains its earlier threshold time', () => {
  assert.deepEqual(snapshot('2024-05-10T17:43Z').observations, [])
  const issued = snapshot('2024-05-10T17:44Z')
  assert.deepEqual(issued.observations, [alert])
  assert.equal(issued.observations[0]?.observedAt, '2024-05-10T17:39Z')
  assert.equal(issued.observations[0]?.publishedAt, '2024-05-10T17:44Z')
  assert.equal(issued.observations[0]?.observedScale, 'G4 (Severe)')
  assert.equal(issued.observations[0]?.validity, null)
  assert.deepEqual(snapshot('2024-05-10T17:43Z').observations, [])
})

test('3. The original window ends independently of an extension or observation', () => {
  assert.equal(snapshot('2024-05-10T23:47Z').warnings[0]?.effective, warning)
  assert.equal(snapshot('2024-05-10T23:48Z').warnings[0]?.effective, extension)
  assert.equal(snapshot('2024-05-10T23:59Z').warnings[0]?.originalStatus, 'in-effect')

  const at = '2024-05-11T00:00Z'
  const final = snapshot(at)
  assert.deepEqual(final.published, [warning, alert, extension])
  assert.equal(final.warnings[0]?.original.validity.to, '2024-05-10T23:59Z')
  assert.equal(final.warnings[0]?.originalStatus, 'ended')
  assert.equal(final.warnings[0]?.status, 'in-effect')
  assert.equal(final.warnings[0]?.effective.validity.to, '2024-05-11T12:00Z')
  assert.deepEqual(final.observations, [alert])

  const withExtensionOnly = getReplaySnapshot([warning, extension], at)
  assert.deepEqual(withExtensionOnly.observations, [])
  const withoutExtension = getReplaySnapshot([warning], at)
  assert.deepEqual(withoutExtension.published, [warning])
  assert.equal(withoutExtension.warnings[0]?.status, 'ended')
  assert.deepEqual(withoutExtension.observations, [])
})

test('Rewinding from the last checkpoint reconstructs an empty earlier snapshot', () => {
  assert.equal(snapshot(replaySteps.at(-1)!).published.length, 3)
  assert.deepEqual(snapshot(replaySteps[0]), {
    at: '2024-05-10T17:15Z',
    published: [],
    warnings: [],
    observations: [],
  })
})

test('Space-weather time formatting is fixed to IST and retains the UTC instant', () => {
  const value = '2026-12-09T05:27:00Z'
  assert.equal(formatIST(value), '9 Dec 2026 · 10:57 AM IST')
  assert.equal(formatUTC(value), '9 Dec 2026 · 5:27:00 AM UTC')
})

test('IST formatting rolls late UTC timestamps into the following India calendar day', () => {
  assert.equal(formatIST('2026-12-31T20:45:00Z'), '1 Jan 2027 · 2:15 AM IST')
})
