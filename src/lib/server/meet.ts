// Google Meet calls shared by the live page, /api/listClassrooms and /api/createClassroom.
import { JWT } from 'google-auth-library'
import { ConferenceRecordsServiceClient, SpacesServiceClient } from '@google-apps/meet'
import {
  PUBSUB_TOPIC,
  SERVICE_CLIENT_EMAIL,
  SERVICE_PRIVATE_KEY,
  SERVICE_SUBJECT
} from '$app/env/private'
import { prisma } from './db.js'
import { cachedLoader } from './ttlCache.js'
import { joinConferences, type ActiveConference } from '../conferences.js'

const createMeetAuth = () => {
  const auth = new JWT({
    email: SERVICE_CLIENT_EMAIL,
    key: SERVICE_PRIVATE_KEY,
    scopes: [
      'https://www.googleapis.com/auth/meetings.space.created',
      'https://www.googleapis.com/auth/meetings.space.readonly'
    ],
    subject: SERVICE_SUBJECT
  })
  // The Meet client turns on self-signed JWTs, which skip domain-wide delegation (subject) and fail
  // with "insufficient OAuth scopes"; setting it here stops it overriding ours
  auth.useJWTAccessWithScope = false
  return auth
}

// One auth client and one pair of gRPC clients per server instance, created on first use: the
// auth client keeps its access token until it expires instead of exchanging a new one per call.
let auth: JWT | undefined
let clients: { records: ConferenceRecordsServiceClient; spaces: SpacesServiceClient } | undefined

export const meetAuth = () => (auth ??= createMeetAuth())

const meetClients = () =>
  (clients ??= {
    records: new ConferenceRecordsServiceClient({ authClient: meetAuth() }),
    spaces: new SpacesServiceClient({ authClient: meetAuth() })
  })

/** Meetings running now on the service account, with their spaces looked up in parallel. */
const listActiveConferences = async (): Promise<ActiveConference[]> => {
  const { records, spaces } = meetClients()
  const [conferences] = await records.listConferenceRecords({ filter: 'end_time IS NULL' })
  const results = await Promise.allSettled(
    conferences
      .filter((c) => c.space)
      .map(async (conference) => {
        const [space] = await spaces.getSpace({ name: conference.space as string })
        if (!space.name || !space.meetingUri) return null
        return {
          name: space.name,
          meetingUri: space.meetingUri,
          meetingCode: space.meetingCode,
          startTime: String(conference.startTime?.seconds ?? Math.floor(Date.now() / 1000))
        }
      })
  )
  return results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []))
}

/**
 * Retries the recording subscription for running classes whose first attempt (in
 * /api/createClassroom) failed; without one the recording never reaches Pub/Sub. Never throws.
 */
const retryRecordingSubscriptions = async (spaceNames: string[]) => {
  if (spaceNames.length === 0) return
  try {
    const pending = await prisma.videoProcess.findMany({
      where: { spaceName: { in: spaceNames }, subscribed: false },
      select: { id: true, spaceName: true }
    })
    await Promise.allSettled(
      pending.map(async ({ id, spaceName }) => {
        if (await subscribeRecording(spaceName)) {
          await prisma.videoProcess.update({ where: { id }, data: { subscribed: true } })
        }
      })
    )
  } catch (e) {
    console.error('recording subscription retry failed', e)
  }
}

// Every open /live tab polls, all as the same impersonated Google user, so the list is shared for
// a few seconds per instance rather than fetched per request (Meet's per-user quota). Each refresh
// also retries missing recording subscriptions, so that happens at most this often too.
const activeConferences = cachedLoader(async () => {
  const conferences = await listActiveConferences()
  await retryRecordingSubscriptions(conferences.map((c) => c.name))
  return conferences
}, 15_000)

/** Forget the cached list, e.g. after creating a class, so the next poll asks Meet again. */
export const clearActiveConferences = () => activeConferences.clear()

/** The running classes this user may join: app-created rooms, and for students only their own. */
export const visibleConferences = async (user: UserInfo): Promise<Conference[]> => {
  if (!user.meta.live && !user.meta.isAdmin) return []
  const conferences = await activeConferences.get()
  if (conferences.length === 0) return []
  const spaces = await prisma.videoProcess.findMany({
    where: {
      spaceName: { in: conferences.map((c) => c.name) },
      ...(user.meta.isAdmin ? {} : { participants: { array_contains: user.id } })
    },
    select: { spaceName: true, className: true, teacher: { select: { displayName: true } } }
  })
  return joinConferences(conferences, spaces)
}

export const createSpace = async () => {
  const [space] = await meetClients().spaces.createSpace({
    space: { config: { accessType: 2, entryPointAccess: 1 } }
  })
  return space
}

/**
 * Asks Workspace Events to report the recording to Pub/Sub; true when the subscription exists
 * (409: an earlier attempt that looked failed had in fact created it).
 */
export const subscribeRecording = async (spaceName: string) => {
  const response = await fetch('https://workspaceevents.googleapis.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${(await meetAuth().getAccessToken()).token}`
    },
    body: JSON.stringify({
      targetResource: `//meet.googleapis.com/${spaceName}`,
      eventTypes: ['google.workspace.meet.recording.v2.fileGenerated'],
      payloadOptions: { includeResource: false },
      notificationEndpoint: { pubsubTopic: PUBSUB_TOPIC }
    })
  })
  if (response.ok || response.status === 409) return true
  console.error('subscribeRecording', response.status, (await response.text()).slice(0, 500))
  return false
}
