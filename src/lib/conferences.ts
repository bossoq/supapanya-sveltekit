// Pure helpers for the live-classroom page, shared by the server and the browser.

export interface ActiveConference {
  name: string
  meetingUri: string
  meetingCode: string | null | undefined
  startTime: string // seconds since the epoch
}

export interface ClassSpace {
  spaceName: string
  className: string
  teacher: { displayName: string }
}

/**
 * Keeps only meetings that this app created (they have a videoProcess row the caller may see) and
 * labels them with the class and teacher, newest first. Other meetings on the Google account,
 * such as a teacher's private calls, never show up, not even for admins.
 */
export const joinConferences = (
  conferences: ActiveConference[],
  spaces: ClassSpace[]
): Conference[] =>
  conferences
    .flatMap((conference) => {
      const space = spaces.find((s) => s.spaceName === conference.name)
      return space
        ? [{ ...conference, className: space.className, teacher: space.teacher.displayName }]
        : []
    })
    .sort((a, b) => Number(b.startTime) - Number(a.startTime))

/** "1 ชั่วโมง 5 นาที 3 วินาที" since the meeting started. */
export const formatElapsed = (startSeconds: string | number, now = Date.now()) => {
  const total = Math.max(0, Math.floor(now / 1000 - Number(startSeconds)))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const seconds = total % 60
  if (hours > 0) return `${hours} ชั่วโมง ${minutes} นาที ${seconds} วินาที`
  if (minutes > 0) return `${minutes} นาที ${seconds} วินาที`
  return `${seconds} วินาที`
}

// a type alias, not an interface, so it fits svelte-multiselect's index-signature Option type
export type StudentOption = {
  label: string
  value: number // userTable.id
}

/**
 * Picker options for inviting students, keyed by id. Display names aren't unique, so a name that
 * appears more than once is shown with its username to tell the students apart.
 */
export const studentOptions = (
  students: { id: number; displayName: string; userLogin: string }[]
): StudentOption[] => {
  const norm = (name: string) => name.trim().toLowerCase()
  const counts = new Map<string, number>()
  for (const s of students)
    counts.set(norm(s.displayName), (counts.get(norm(s.displayName)) ?? 0) + 1)
  return students.map((s) => ({
    label:
      (counts.get(norm(s.displayName)) ?? 0) > 1
        ? `${s.displayName} (${s.userLogin})`
        : s.displayName,
    value: s.id
  }))
}
