const istFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const utcFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
})

function format(value: string, formatter: Intl.DateTimeFormat, zone: string) {
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(value)).map(part => [part.type, part.value]),
  )
  const meridiem = parts.dayPeriod?.toUpperCase() ?? ''
  const second = parts.second ? `:${parts.second}` : ''
  return `${parts.day} ${parts.month} ${parts.year} · ${parts.hour}:${parts.minute}${second} ${meridiem} ${zone}`
}

export function formatIST(value: string) {
  return format(value, istFormatter, 'IST')
}

export function formatUTC(value: string) {
  return format(value, utcFormatter, 'UTC')
}

export function formatISTClock(value: string) {
  const parts = Object.fromEntries(
    istFormatter.formatToParts(new Date(value)).map(part => [part.type, part.value]),
  )
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod?.toUpperCase() ?? ''} IST`
}
