import { describe, expect, it } from 'vitest'
import { bylineName, formatThaiDate, formatThaiDateTime, recordingDateLabel } from './dates.js'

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

describe('formatThaiDateTime', () => {
  it('shows date and time in Bangkok', () => {
    expect(formatThaiDateTime('2026-12-14T18:30:05Z')).toBe('15 ธันวาคม 2569 01:30:05')
  })
})

describe('recordingDateLabel', () => {
  it('shows a UTC timestamp in Bangkok time', () => {
    expect(recordingDateLabel('https://vod.example/IKVideo_20261214183005/index.m3u8')).toBe(
      '15 ธันวาคม 2569 01:30:05'
    )
  })

  it('shows a date-only name as that Bangkok date', () => {
    expect(recordingDateLabel('IKVideo_20261214.mp4')).toBe('14 ธันวาคม 2569')
  })

  it('returns an empty string for other names or impossible dates', () => {
    expect(recordingDateLabel('lesson-1.mp4')).toBe('')
    expect(recordingDateLabel('IKVideo_20261399')).toBe('')
  })
})
