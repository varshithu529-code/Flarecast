import { getReplaySnapshot } from './replay.ts'
import type { ReplaySnapshot } from './replay.ts'
import type { Record, UtcMinute } from '../domain/replay.ts'

function evidenceKey(snapshot: ReplaySnapshot) {
  return JSON.stringify([
    snapshot.published.map(record => record.id),
    snapshot.warnings.map(warning => [warning.originalStatus, warning.status]),
  ])
}

export function storyCheckpoints(records: readonly Record[], steps: readonly UtcMinute[]) {
  const keys = steps.map(at => evidenceKey(getReplaySnapshot(records, at)))
  return steps.filter((_, index) => index === 0 || keys[index] !== keys[index - 1])
}

export const questions = {
  '2024-05-10T17:16Z': {
    question: 'What can you conclude from this warning?',
    options: ['NOAA expects G3 or greater.', 'NOAA measured G3 at 17:15.'],
    answer: 0,
    explanation: '17:15 was the start of the forecast window. The warning predicts a level and contains no observation.',
    evidence: 'may10-warning',
  },
  '2024-05-10T17:44Z': {
    question: 'When could a reader first see the G4 evidence in this replay?',
    options: ['17:39 UTC, when the threshold was reached.', '17:44 UTC, when NOAA issued the alert.'],
    answer: 1,
    explanation: 'The alert records when the threshold was reached. The public evidence enters this replay five minutes later.',
    evidence: 'may10-g4-alert',
  },
  '2024-05-11T00:00Z': {
    question: 'Which warning applies after midnight?',
    options: ['The warning ended and there is an all-clear.', 'The original period ended and the extension remains active.'],
    answer: 1,
    explanation: 'The original period ended at 23:59 UTC. The extension continues through 12:00 UTC on 11 May.',
    evidence: 'may10-extension',
  },
} as const

export type Question = (typeof questions)[keyof typeof questions]