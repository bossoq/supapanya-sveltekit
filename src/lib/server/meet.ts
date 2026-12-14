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
import { joinConferences, type ActiveConference } from '../conferences.js'

export const createMeetAuth = () => {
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

/** Meetings running now on the service account, with their spaces looked up in parallel. */
export const listActiveConferences = async (auth: JWT): Promise<ActiveConference[]> => {
  const records = new ConferenceRecordsServiceClient({ authClient: auth })
  const spaces = new SpacesServiceClient({ authClient: auth })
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

/** The running classes this user may join: app-created rooms, and for students only their own. */
export const visibleConferences = async (user: UserInfo): Promise<Conference[]> => {
  if (!user.meta.live && !user.meta.isAdmin) return []
  const conferences = await listActiveConferences(createMeetAuth())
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

export const createSpace = async (auth: JWT) => {
  const client = new SpacesServiceClient({ authClient: auth })
  const [space] = await client.createSpace({
    space: { config: { accessType: 2, entryPointAccess: 1 } }
  })
  return space
}

/** Asks Workspace Events to report the recording to Pub/Sub; true when the subscription was made. */
export const subscribeRecording = async (auth: JWT, spaceName: string) => {
  const response = await fetch('https://workspaceevents.googleapis.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${(await auth.getAccessToken()).token}`
    },
    body: JSON.stringify({
      targetResource: `//meet.googleapis.com/${spaceName}`,
      eventTypes: ['google.workspace.meet.recording.v2.fileGenerated'],
      payloadOptions: { includeResource: false },
      notificationEndpoint: { pubsubTopic: PUBSUB_TOPIC }
    })
  })
  return response.status === 200
}
