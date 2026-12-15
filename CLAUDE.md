# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start development server
pnpm build        # Production build
pnpm preview      # Preview production build
pnpm check        # Type-check with svelte-check
pnpm check:watch  # Type-check in watch mode
pnpm lint         # Check formatting (prettier) and linting (eslint)
pnpm format       # Auto-fix formatting with prettier
```

Tests run with `pnpm test` (vitest, `src/**/*.test.ts`).

After adding/modifying Prisma schema: `pnpm exec prisma generate` (runs automatically via `postinstall`). The `prisma` CLI is a devDependency (Vercel installs those for the build); `pnpm-workspace.yaml` overrides a few of its transitive dependencies for security advisories.
For DB migrations: `pnpm exec prisma migrate dev`.

Migration quirks:

- A fresh database: `0_init` already creates `videoAccess`, so `prisma migrate deploy` fails on `1_add_video_access_table`. Run `prisma migrate resolve --rolled-back 1_add_video_access_table`, `prisma migrate resolve --applied 1_add_video_access_table`, then `prisma migrate deploy` again.
- Production (Supabase): every table in `public` is owned by the `prisma` role (transferred from `postgres` on 2026-12-15), so `prisma migrate deploy` with `DIRECT_URL` as the `prisma` user can alter them. `anon`/`authenticated` have no grants on app tables (the app doesn't use the Data API); keep it that way for new tables.

## Architecture

**Stack:** SvelteKit 3 + Svelte 5, TypeScript, PostgreSQL via Prisma, Tailwind CSS.

### Authentication

Sessions are HS256 JWTs (`{ uid, pv, at }`, 7-day `exp`; `at` is the login time, kept on renewal, and a session ends 30 days after it however often it is renewed) in the HTTP-only `accessToken` cookie. `src/hooks.server.ts` verifies the token, loads the user from `userTable` on every request and sets `event.locals.user` (typed as `UserInfo | null` in `src/app.d.ts`) from the database row, not the token. A missing or deactivated (`authorised = false`) account, a password change or "sign out other devices" on `/account` (`pv` is a hash of the stored password hash and `userTable.sessionVersion`, which that button bumps; see `passwordVersion` in `src/lib/server/session.ts`), or a generated password left unchanged for 7 days, ends the session. The cookie is re-issued when less than half its life remains; a bad token is cleared and the visitor continues anonymously. If the user lookup itself fails (database down), the cookie is kept and any request that would need a login gets a 503 (JSON for `/api/*`) instead of a login redirect or 401; public pages are served as to an anonymous visitor. Any load, action or endpoint that then fails to reach the database also answers 503 (`handleError` in `src/hooks.server.ts`, which recognises connection, auth, timeout and pool errors with `isDatabaseUnavailable` in `src/lib/server/dbErrors.ts`): `+error.svelte` shows an outage message with a retry button, `src/error.html` is the static fallback for errors the app can't render a page for (such as the hook's own 503), and 503 responses carry `retry-after: 30`. The hook's own 503 is returned as a `Response` (`outageResponse`: that static page with a strict CSP, or JSON for `__data.json` and `/api`) rather than thrown, so it gets the security headers too. The home page's latest-articles list is left out, not the whole page, when the database is unreachable. The pool cuts off a query after 10 s (`query_timeout` in `src/lib/server/db.ts`, client side; the transaction pooler doesn't take `statement_timeout`), which also answers 503. Cookie options live in `setSessionCookie` / `clearSessionCookie` (`src/lib/server/jwt.ts`).

The hook gates paths (`decideAccess` in `src/lib/server/access.ts`, on the decoded path): anonymous requests to non-public pages redirect to `/login?redirectTo=<path>` (a path with no route falls through to the 404 page instead), anonymous `/api/*` requests get a 401 JSON, and admin-only paths (`/register`, `/vodlist`) require `meta.isAdmin`. Logout is a POST form action (`/logout`); a GET only redirects home. Failed logins are throttled in the `loginThrottle` table (`src/lib/server/loginThrottle.ts`): each attempt is reserved atomically before bcrypt runs and given back on success, and the throttle fails open if the table is unreachable. The hook also sets security headers; the CSP is SvelteKit's `csp` option in `vite.config.ts` (nonces, so no inline scripts).

Passwords are hashed with `bcryptjs`. Login/logout live at `/login` and `/logout`. JWT secret comes from env var `JWT_SECRET`, at least 32 characters (`src/lib/server/envRules.ts`; a shorter one fails the build). It is a static variable, so it is inlined into the server bundle and changing it needs a redeploy.

### Database

Prisma with PostgreSQL. Schema at `prisma/schema.prisma`. Key tables:

- `userTable` — users with a `meta` JSON column holding `{ isAdmin, role, live }`
- `postTable` — blog posts and course content; `postContent` is TipTap JSON; `postType` distinguishes `'blog'` from `'course'`
- `videoTable` — HLS/MP4 video metadata
- `videoProcess` — classroom session recordings

Env vars needed: `DATABASE_URL` (the app's connection: Supabase's transaction pooler, port 6543; `src/lib/server/db.ts` caps the pool per instance) and `DIRECT_URL` (session/direct connection, port 5432, used by the Prisma CLI through `prisma.config.ts`; falls back to `DATABASE_URL` when unset). Functions run in `sin1`, next to the database. App code reads env vars from `$app/env/private` / `$app/env/public`, and every variable must be declared in `src/env.ts`. Google Meet classroom features also require `SERVICE_CLIENT_EMAIL`, `SERVICE_PRIVATE_KEY`, `SERVICE_SUBJECT`, and `PUBSUB_TOPIC` (Google Cloud Pub/Sub topic for recording events); they are read at runtime, not inlined into the build, so the private key stays out of build output. Image uploads require `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, and `R2_PUBLIC_URL` (optional at startup; uploads return 503 without them).

### Routes and API

Page routes under `src/routes/` follow SvelteKit file conventions (`+page.svelte`, `+page.server.ts`, `+layout.server.ts`). Server-side data loading uses Prisma directly — there is no separate backend service.

API endpoints at `src/routes/api/` handle mutations (blog CRUD, image processing, classroom management). They use `event.locals.user` (populated by `hooks.server.ts`) for auth — do not re-decode the JWT cookie in handlers. Parse request bodies with the hand-written parsers in `src/lib/server/validate.ts` and return 400 on bad input; take author/owner ids from `locals.user`, never from the body.

### Content and Media

- **Rich text:** TipTap editor (`src/lib/components/TipTap.svelte`). Content is stored as TipTap JSON and rendered to HTML on the server by `renderContent` (`src/lib/server/renderContent.ts`); pages pass that HTML to `ContentView.svelte`, which loads the editor with a dynamic import only when an admin enters edit mode, so public pages ship no ProseMirror. After saving, call `invalidateAll()` to get the new HTML. Images carry `alt` text: set it in the upload bubble, or select an image and use the toolbar's "คำอธิบายภาพ (alt)" button. Images are never stored inline: a pasted image file is uploaded like a picked one, pasted HTML (Word) loses its `data:` images with a toast, and saves containing one get a 400 (`hasInlineImage`, `src/lib/server/validate.ts`). Rendered images have `loading="lazy"`.
- **Icons:** Remix Icon symbols from `src/lib/assets/icons.svg` (import it as `#lib/assets/icons.svg?no-inline` and use `<use xlink:href="{url}#ri-<name>">`). It holds only the icons the code mentions; after adding or changing one run `pnpm icons` to regenerate it (`pnpm test` fails while it is stale).
- **Video:** Video.js 10 (`@videojs/html`), with `<hlsjs-video>` for HLS. `Player.svelte` loads the custom elements client-side in `onMount`. `src/lib/utils.ts` builds MP4/HLS sources; MP4s have no quality menu, so `pickVideoSrc` picks one from the player width × pixel ratio. Playback position is saved to `localStorage` by `Player.svelte` (Video.js doesn't yet), keyed by the unsigned URL.
- **Signed video URLs:** when `VOD_SIGNING_SECRET` is set, the vod/studytips/portfolio loaders and the home page's promo folders sign each `baseUrl` with `signVod` (`src/lib/server/vod.ts`, which logs an error in production when the secret is missing; the pure logic is `signVodBaseUrl` in `src/lib/server/vodSign.ts`) as `https://vod.supapanya.com/_s/<expires>/<sig>/<folder>`, `sig = base64url(md5("<expires>:<folder>:<secret>"))`, expiry bucketed 6–12 h. nginx on the video host checks it with `secure_link` (403 bad signature, 410 expired); the secret must match the one in its config. One signature covers a folder, so HLS playlists' relative URLs stay valid.
- **Images:** `/api/processImage` resizes to WebP with `sharp`, uploads to Cloudflare R2 (`src/lib/server/storage.ts`) and returns the public URL, which is what `postPicture` and TipTap image nodes store. Keys are content hashes. `src/lib/server/imageStore.ts` holds the R2 logic with no SvelteKit imports so `scripts/migrate-images-to-r2.ts` can share it.

### Imports and config

Import from `src/lib` with the `#lib/...` subpath alias (declared in `package.json` `imports`; add `.js` for TS modules, e.g. `#lib/server/db.js`). SvelteKit config lives in the `sveltekit({...})` plugin in `vite.config.ts` — there is no `svelte.config.js`.

### Stores and client API calls

`src/lib/store.ts` exports:

- `darkTheme` — boolean, persisted to localStorage
- `toastsList` — array of toast notifications consumed by `ToastNotify.svelte`; add one with `addToast(message, type)` rather than updating the store by hand

Call the JSON API through `postJson` / `requestJson` / `uploadImage` in `src/lib/api.ts`: they show a toast for an expired session (401), a non-JSON reply or no network, and return `{ ok, data }` or `{ ok: false, status, message, handled }` so callers only report ordinary failures.

### Admin pages

- `/users` — admin user management (form actions: live access, admin role, deactivate, reset password, rename). Usernames (`/register`) are 3–32 of `a-z 0-9 . _ -` and display names up to 100 characters with no control characters (`src/lib/userRules.ts`, checked by `usernameError` / `displayNameError`). Guards in `src/lib/server/userAdmin.ts`: an admin can't demote/deactivate themselves and the last active admin can't be removed. Every change made through `/register` and `/users` (create, password reset, live on/off, promote/demote, deactivate/activate, rename) is written to the `adminAudit` table in the same transaction as the change (`recordAudit`, `src/lib/server/audit.ts`; action names and Thai labels in `src/lib/audit.ts`), and `/users` shows the 50 newest entries. Refused changes are not logged. `adminAudit` has RLS on and no `anon`/`authenticated` grants.
- `/vodlist` edits and deletes only lesson videos (`type = 'vod'`); a study-tips or portfolio id gets a 404.
- Passwords are never chosen by an admin: `/register` and the `/users` reset generate one (`generatePassword`, `src/lib/server/passwords.ts`: 12 letters and digits with upper, lower and a digit, no look-alikes such as 0/O, 1/l/I), store only the hash, set `userTable.mustChangePassword` and `passwordIssuedAt`, and show it once in `CredentialsCard.svelte` as a message to copy and send (`credentialsMessage`, `src/lib/credentials.ts`). While the flag is set, `decideAccess` sends every page to `/account?redirectTo=<path>` and answers the API with 403. A generated password expires 7 days after it was issued (`temporaryPasswordExpired`): login answers 403 with a message to ask the school, the session ends, and `/users` shows a red badge until an admin resets it again. Passwords users chose never expire. An admin can also set `mustChangePassword` on an account without generating a password (done for every existing non-admin account on 2026-12-15): `passwordIssuedAt` stays null, so nothing expires, and `/account` asks for the current password rather than a temporary one (`locals.user.temporaryPassword` tells the two apart).
- `/account` — any logged-in user changes their own password (the session is re-issued with the new password version). The new password must differ from the current one, and it is saved only if the stored hash is still the one just verified (`replacePasswordIfUnchanged`, `src/lib/server/passwordChange.ts`), so a change racing an admin reset can't undo the reset (409 instead); a forced change clears `mustChangePassword` and continues to `redirectTo` (carried in the form's action URL, since a failed attempt resets the form).
- `/blog/new` and `/blog/[id]/edit` share `BlogForm.svelte` (unsaved-changes guard, upload busy state); new posts go through `/api/blogCreate`. A published blog post's link is unique (partial unique index from migration 5, Prisma `partialIndexes` preview); create/update answer 409 on a clash. Deleting archives a post (`postStatus = 'archived'`), and archived posts can't be edited (404), so an edit never re-publishes one. Admins restore them from the "บทความที่ลบแล้ว" section at the bottom of `/blog` (`/api/blogRestore`, which takes a new `postLink` when a published post has taken the old one).
- Live classes: Google Meet calls live in `src/lib/server/meet.ts`; pure helpers (`joinConferences`, `formatElapsed`) in `src/lib/conferences.ts`. Only meetings created by the app (with a `videoProcess` row) are listed, admins included. The Google clients are shared per instance and the active-meeting list is cached for 15 s (`cachedLoader`, `src/lib/server/ttlCache.ts`), since every open `/live` tab polls every 30 s (paused while the tab is hidden). Students are invited by user id; the picker labels repeated display names with the username (`studentOptions`). If the recording subscription (`subscribeRecording`) fails when a class is created, the row is stored with `subscribed = false` and each refresh of the active list retries it while the class is running.

### Styling

Tailwind CSS 4, configured in CSS in `src/app.css` (there is no `tailwind.config.*`; it runs via `@tailwindcss/vite`). Dark mode uses the class strategy (`@custom-variant dark`). Custom brand colors are in `@theme`: `blue-light-key` (#41bfd0), `blue-dark-key` (#1e3d59), `green-light-key` (#60ceb0). These light brand colors fail WCAG AA contrast as text or under white text, so text-bearing surfaces use the derived tokens next to them (`blue-key-strong`, `blue-tint`, `green-tint`, `green-key-strong`, …) and buttons use the `btn-primary` (navy on brand cyan) or `btn-quiet` (navy on a pale tint, for repeated per-row actions) utilities from `src/app.css` rather than raw colors. Keep text at 4.5:1 (3:1 for large text and icons). No semicolons, single quotes, 100-char print width (see `.prettierrc`).
