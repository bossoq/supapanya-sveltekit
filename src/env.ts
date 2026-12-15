import { defineEnvVars } from '@sveltejs/kit/env'
import { jwtSecret } from '#lib/server/envRules.js'

export const variables = defineEnvVars({
  PUBLIC_GOOGLE_ANALYTICS: { public: true, static: true },
  SERVICE_CLIENT_EMAIL: { static: true },
  SERVICE_PRIVATE_KEY: { static: true },
  SERVICE_SUBJECT: { static: true },
  PUBSUB_TOPIC: { static: true },
  DATABASE_URL: { schema: (input) => input ?? '' },
  JWT_SECRET: { static: true, schema: jwtSecret },
  // Optional so the app still starts without them; image uploads fail until all five are set.
  R2_ACCOUNT_ID: { schema: (input) => input ?? '' },
  R2_ACCESS_KEY_ID: { schema: (input) => input ?? '' },
  R2_SECRET_ACCESS_KEY: { schema: (input) => input ?? '' },
  R2_BUCKET: { schema: (input) => input ?? '' },
  R2_PUBLIC_URL: { schema: (input) => input ?? '' },
  // Shared with nginx's secure_link on vod.supapanya.com. Unset: video URLs stay unsigned.
  VOD_SIGNING_SECRET: { schema: (input) => input ?? '' }
})
