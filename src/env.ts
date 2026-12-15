import { defineEnvVars } from '@sveltejs/kit/env'
import { jwtSecret } from '#lib/server/envRules.js'

export const variables = defineEnvVars({
  PUBLIC_GOOGLE_ANALYTICS: { public: true, static: true },
  // Read at runtime rather than inlined into the server bundle (and its source maps), so the
  // service account's private key never ends up in build output. Optional: without them only the
  // live classes fail.
  SERVICE_CLIENT_EMAIL: { schema: (input) => input ?? '' },
  SERVICE_PRIVATE_KEY: { schema: (input) => input ?? '' },
  SERVICE_SUBJECT: { schema: (input) => input ?? '' },
  PUBSUB_TOPIC: { schema: (input) => input ?? '' },
  DATABASE_URL: { schema: (input) => input ?? '' },
  JWT_SECRET: { static: true, schema: jwtSecret },
  // Optional so the app still starts without them; image uploads fail until all five are set.
  R2_ACCOUNT_ID: { schema: (input) => input ?? '' },
  R2_ACCESS_KEY_ID: { schema: (input) => input ?? '' },
  R2_SECRET_ACCESS_KEY: { schema: (input) => input ?? '' },
  R2_BUCKET: { schema: (input) => input ?? '' },
  R2_PUBLIC_URL: { schema: (input) => input ?? '' },
  // Shared with nginx's secure_link on vod.supapanya.com. Unset: video URLs stay unsigned (and
  // fail there), which signVod in src/lib/server/vod.ts logs as an error.
  VOD_SIGNING_SECRET: { schema: (input) => input ?? '' }
})
