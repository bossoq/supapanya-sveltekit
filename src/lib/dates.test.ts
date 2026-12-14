import { describe, expect, it } from 'vitest'
import { bylineName, formatThaiDate } from './dates.js'

describe('formatThaiDate', () => {
  it('uses the Buddhist-era year and Bangkok time', () => {
    expect(formatThaiDate('2026-12-14T00:00:00Z')).toBe('14 ธันวาคม 2569')
    // 18:30 UTC is already the next day in Bangkok
    expect(formatThaiDate(new Date('2026-12-14T18:30:00Z'))).toBe('15 ธันวาคม 2569')
  })
})

describe('bylineName', () => {
  it('takes the first word and falls back to the team name', () => {
    expect(bylineName('ครูก้อย ศุภปัญญา')).toBe('ครูก้อย')
    expect(bylineName('  ')).toBe('ทีมงานศุภปัญญา')
    expect(bylineName(null)).toBe('ทีมงานศุภปัญญา')
  })
})
