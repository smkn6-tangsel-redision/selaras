// =============================================================================
// Selaras — Helper Tanggal Aman Timezone ("YYYY-MM-DD")
// Default timezone: Asia/Jakarta (WIB) agar streak & heatmap tidak geser UTC.
// =============================================================================

const DEFAULT_TIME_ZONE = 'Asia/Jakarta'
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function parseDateStringUTC(dateStr: string): Date {
  const match = DATE_PATTERN.exec(dateStr)
  if (!match) {
    throw new RangeError(`Format tanggal tidak valid: "${dateStr}". Harus YYYY-MM-DD.`)
  }
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const utc = new Date(Date.UTC(y, m - 1, d))
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    throw new RangeError(`Nilai tanggal tidak valid: "${dateStr}".`)
  }
  return utc
}

/** Tanggal hari ini dalam format "YYYY-MM-DD" sesuai timezone WIB */
export function getTodayDateString(timeZone: string = DEFAULT_TIME_ZONE): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(new Date()) // Output en-CA selalu "YYYY-MM-DD"
}

/** Menggeser string "YYYY-MM-DD" sebanyak `days` hari (aman dari DST/timezone) */
export function addDays(dateStr: string, days: number): string {
  if (!Number.isFinite(days)) {
    throw new RangeError(`Nilai offset hari tidak valid: ${days}.`)
  }
  const base = parseDateStringUTC(dateStr)
  const utc = new Date(
    Date.UTC(
      base.getUTCFullYear(),
      base.getUTCMonth(),
      base.getUTCDate() + Math.trunc(days)
    )
  )
  const year = utc.getUTCFullYear()
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const day = String(utc.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Daftar `count` tanggal berurutan dari terlama ke `endDate` (default: hari ini) */
export function getLastNDates(
  count: number,
  endDate: string = getTodayDateString()
): string[] {
  const result: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    result.push(addDays(endDate, -i))
  }
  return result
}

/** Menghasilkan kunci bulan "YYYY-MM" dari string "YYYY-MM-DD" */
export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7)
}

/** Menghasilkan kunci ISO week "YYYY-Www" (mis. "2026-W52") dari "YYYY-MM-DD" */
export function getISOWeekKey(dateStr: string): string {
  const target = parseDateStringUTC(dateStr)
  const dayNum = target.getUTCDay() || 7 // Senin=1 .. Minggu=7
  target.setUTCDate(target.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}
