import { prisma } from '#lib/server/db.js'
import { badRequest, parseClassroomInput, readJson } from '#lib/server/validate.js'
import { JWT } from 'google-auth-library'
import { SpacesServiceClient } from '@google-apps/meet'
import {
  PUBSUB_TOPIC,
  SERVICE_CLIENT_EMAIL,
  SERVICE_PRIVATE_KEY,
  SERVICE_SUBJECT
} from '$app/env/private'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, locals }) => {
  const user = locals.user
  if (!user) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 })
  }
  if (!user.meta.isAdmin) {
    return Response.json({ message: 'Forbidden' }, { status: 403 })
  }

  const parsed = parseClassroomInput(await readJson(request))
  if (!parsed.ok) return badRequest(parsed.error)
  const { className, participants } = parsed.value

  // only existing, active accounts can be invited
  const found = await prisma.userTable.count({
    where: { id: { in: participants }, authorised: true }
  })
  if (found !== participants.length) return badRequest('Unknown participants')

  const saclient = createJWT()
  const space = await createSpace(saclient)
  if (!space.name) {
    return Response.json({ message: 'Failed to create space' }, { status: 500 })
  }
  const resp = await subscribeRecording(saclient, space.name)
  const subscribed = resp.status === 200
  try {
    await prisma.videoProcess.create({
      data: {
        spaceName: space.name,
        subscribed,
        participants,
        teacherId: user.id,
        className
      }
    })
  } catch (_e) {
    return Response.json({ message: 'Failed to create space' }, { status: 500 })
  }
  return Response.json({
    success: true,
    message: 'Space Created',
    meetingUri: space.meetingUri
  })
}

const createJWT = () => {
  const saclient = new JWT({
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
  saclient.useJWTAccessWithScope = false
  return saclient
}

const createSpace = async (saclient: JWT) => {
  const client = new SpacesServiceClient({ authClient: saclient })
  const [space] = await client.createSpace({
    space: {
      config: {
        accessType: 2,
        entryPointAccess: 1
      }
    }
  })
  return space
}

const subscribeRecording = async (saclient: JWT, spaceName: string) => {
  const payload = {
    targetResource: `//meet.googleapis.com/${spaceName}`,
    eventTypes: ['google.workspace.meet.recording.v2.fileGenerated'],
    payloadOptions: { includeResource: false },
    notificationEndpoint: { pubsubTopic: PUBSUB_TOPIC }
  }
  return fetch('https://workspaceevents.googleapis.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${(await saclient.getAccessToken()).token}`
    },
    body: JSON.stringify(payload)
  })
}
