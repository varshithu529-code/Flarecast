import type { Record, UtcMinute } from '../domain/replay.ts'

const noaaArchive = 'https://www.ngdc.noaa.gov/stp/space-weather/swpc-products/weekly_reports/PRFs_of_SGD/2024/05/prf2541.pdf'
const transpowerLog = 'https://static.transpower.co.nz/public/bulk-upload/documents/Event%204457%20-%20Gannon%20geomagnetic%20storm%20response%20summary%20and%20lessons%20learnt.pdf'

// Saved wording excerpts, with issue minutes checked against NOAA SWPC PRF 2541.
// The alert's threshold time and source scale also appear in the forwarded product.
export const may2024Records = [
  {
    id: 'may10-warning',
    type: 'warning',
    publishedAt: '2024-05-10T17:16Z',
    validity: { from: '2024-05-10T17:15Z', to: '2024-05-10T23:59Z' },
    predictedScale: 'G3 or greater',
    observedAt: null,
    observedScale: null,
    source: {
      excerpt: 'WARNING: Geomagnetic K-index of 7 or greater expected',
      links: [
        { label: 'NOAA issue archive (PDF)', url: noaaArchive + '#page=5' },
        { label: 'Bulletin wording in Transpower’s log (PDF)', url: transpowerLog + '#page=26' },
      ],
    },
  },
  {
    id: 'may10-g4-alert',
    type: 'alert',
    publishedAt: '2024-05-10T17:44Z',
    validity: null,
    observedAt: '2024-05-10T17:39Z',
    observedScale: 'G4 (Severe)',
    source: {
      excerpt: 'ALERT: Geomagnetic K-index of 8, 9-\nThreshold Reached: 2024 May 10 1739 UTC\nNOAA Scale: G4 - Severe',
      links: [
        { label: 'NOAA issue archive (PDF)', url: noaaArchive + '#page=6' },
        { label: 'Alert as issued (forwarded NOAA message)', url: 'https://ias-indy.groups.io/g/main/topic/alert_geomagnetic_k_index_of/106025753' },
      ],
    },
  },
  {
    id: 'may10-extension',
    type: 'extension',
    extendsWarningId: 'may10-warning',
    publishedAt: '2024-05-10T23:48Z',
    validity: { from: '2024-05-10T17:15Z', to: '2024-05-11T12:00Z' },
    predictedScale: 'G3 or greater',
    observedAt: null,
    observedScale: null,
    source: {
      excerpt: 'EXTENDED WARNING: Geomagnetic K-index of 7 or greater expected (G3 or greater).',
      links: [
        { label: 'NOAA issue archive (PDF)', url: noaaArchive + '#page=6' },
        { label: 'Extension wording in Transpower’s log (PDF)', url: transpowerLog + '#page=29' },
      ],
    },
  },
] as const satisfies readonly Record[]

export const replaySteps = [
  '2024-05-10T17:15Z',
  '2024-05-10T17:16Z',
  '2024-05-10T17:17Z',
  '2024-05-10T17:43Z',
  '2024-05-10T17:44Z',
  '2024-05-10T23:48Z',
  '2024-05-11T00:00Z',
] as const satisfies readonly UtcMinute[]
