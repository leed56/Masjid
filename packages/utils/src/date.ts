const COLOMBO_TZ = 'Asia/Colombo'

export function formatDate(dateStr: string | null | undefined, locale = 'en-LK'): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return String(dateStr)
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: COLOMBO_TZ,
  }).format(d)
}

export function getMonthLabel(year: number, month: number, locale = 'en'): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  )
}

export function formatISODate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getTodayColombo(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COLOMBO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const y = parts.find(p => p.type === 'year')?.value ?? '2026'
  const m = parts.find(p => p.type === 'month')?.value ?? '01'
  const d = parts.find(p => p.type === 'day')?.value ?? '01'
  return `${y}-${m}-${d}`
}

export function getCurrentYearMonth(): { year: number; month: number } {
  const today = getTodayColombo()
  const [y = 2026, m = 1] = today.split('-').map(Number)
  return { year: y, month: m }
}

export function getMonthDateRange(year: number, month: number): { start: string; end: string } {
  const lastDay = new Date(year, month, 0).getDate()
  return {
    start: formatISODate(year, month, 1),
    end: formatISODate(year, month, lastDay),
  }
}
