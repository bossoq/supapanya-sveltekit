// Dates are shown in Thai with the Buddhist-era year, in Bangkok time, so the server (UTC on
// Vercel) and the browser render the same day and hydration doesn't flip a date near midnight.
const thaiDate = new Intl.DateTimeFormat('th-TH', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Bangkok'
})

export const formatThaiDate = (date: Date | string) => thaiDate.format(new Date(date))

/** First word of a display name for bylines, e.g. 'ครูก้อย ศุภปัญญา' → 'ครูก้อย'. */
export const bylineName = (displayName: string | null | undefined) =>
  displayName?.trim().split(/\s+/)[0] || 'ทีมงานศุภปัญญา'
