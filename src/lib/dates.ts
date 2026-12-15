// Dates are shown in Thai with the Buddhist-era year, in Bangkok time, so the server (UTC on
// Vercel) and the browser render the same day and hydration doesn't flip a date near midnight.
const thaiDate = new Intl.DateTimeFormat('th-TH', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Bangkok'
})

export const formatThaiDate = (date: Date | string) => thaiDate.format(new Date(date))

const thaiDateTime = new Intl.DateTimeFormat('th-TH', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Asia/Bangkok'
})

/** Date and time in Thai, Bangkok time, e.g. '15 ธันวาคม 2569 01:30:05'. */
export const formatThaiDateTime = (date: Date | string) =>
  thaiDateTime.format(new Date(date)).replace(' เวลา', '')

/**
 * When a classroom recording was made, from its file name: `IKVideo_YYYYMMDDhhmmss` (UTC) gives
 * date and time, `IKVideo_YYYYMMDD` (a Bangkok date) the date only, anything else ''.
 */
export const recordingDateLabel = (url: string): string => {
  const full = url.match(/IKVideo_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/)
  if (full) {
    const [, y, mo, d, h, mi, sec] = full
    const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:${sec}Z`)
    return isNaN(date.getTime()) ? '' : formatThaiDateTime(date)
  }
  const day = url.match(/IKVideo_(\d{4})(\d{2})(\d{2})/)
  if (day) {
    const date = new Date(`${day[1]}-${day[2]}-${day[3]}T00:00:00+07:00`)
    return isNaN(date.getTime()) ? '' : formatThaiDate(date)
  }
  return ''
}

/** First word of a display name for bylines, e.g. 'ครูก้อย ศุภปัญญา' → 'ครูก้อย'. */
export const bylineName = (displayName: string | null | undefined) =>
  displayName?.trim().split(/\s+/)[0] || 'ทีมงานศุภปัญญา'
