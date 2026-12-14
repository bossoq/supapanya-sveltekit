import { describe, expect, it } from 'vitest'
import { formatElapsed, joinConferences, studentOptions } from './conferences.js'

const conf = (name: string, startTime: string) => ({
  name,
  meetingUri: `https://meet.google.com/${name}`,
  meetingCode: name,
  startTime
})

describe('joinConferences', () => {
  it('keeps only meetings created by the app, labelled and newest first', () => {
    const result = joinConferences(
      [conf('spaces/a', '100'), conf('spaces/private', '300'), conf('spaces/b', '200')],
      [
        { spaceName: 'spaces/a', className: 'M4', teacher: { displayName: 'ครู ก' } },
        { spaceName: 'spaces/b', className: 'M5', teacher: { displayName: 'ครู ข' } }
      ]
    )
    expect(result.map((c) => [c.name, c.className, c.teacher])).toEqual([
      ['spaces/b', 'M5', 'ครู ข'],
      ['spaces/a', 'M4', 'ครู ก']
    ])
  })
})

describe('formatElapsed', () => {
  const start = 1_800_000_000
  it.each([
    [0, '0 วินาที'],
    [59, '59 วินาที'],
    [61, '1 นาที 1 วินาที'],
    [3600 + 5 * 60 + 3, '1 ชั่วโมง 5 นาที 3 วินาที'],
    [2 * 3600 + 59 * 60, '2 ชั่วโมง 59 นาที 0 วินาที']
  ])('%i seconds -> %s', (elapsed, text) => {
    expect(formatElapsed(String(start), (start + elapsed) * 1000)).toBe(text)
  })
  it('never goes negative when clocks disagree', () => {
    expect(formatElapsed(start, (start - 10) * 1000)).toBe('0 วินาที')
  })
})

describe('studentOptions', () => {
  it('keys students by id and adds the username only to repeated names', () => {
    expect(
      studentOptions([
        { id: 1, displayName: 'ต้น', userLogin: 'ton1' },
        { id: 2, displayName: 'ต้น ', userLogin: 'ton2' },
        { id: 3, displayName: 'ฝน', userLogin: 'fon' }
      ])
    ).toEqual([
      { label: 'ต้น (ton1)', value: 1 },
      { label: 'ต้น  (ton2)', value: 2 },
      { label: 'ฝน', value: 3 }
    ])
  })
})
