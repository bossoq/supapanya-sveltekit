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

After adding/modifying Prisma schema: `pnpm exec prisma generate` (runs automatically via `postinstall`).
For DB migrations: `pnpm exec prisma migrate dev`.

## Architecture

**Stack:** SvelteKit 3 + Svelte 5, TypeScript, PostgreSQL via Prisma, Tailwind CSS.

### Authentication

JWT tokens stored in HTTP-only cookies. Token decoding happens in `src/hooks.server.ts`, which populates `event.locals.user` (typed as `UserInfo | undefined` in `src/app.d.ts`). Public paths, user paths, and admin-only paths (`/register`, `/vodedit`, `/vodlist`) are gated in the hook.

Passwords are hashed with `bcryptjs`. Login/logout live at `/login` and `/logout`. JWT secret comes from env var `JWT_SECRET`.

### Database

Prisma with PostgreSQL. Schema at `prisma/schema.prisma`. Key tables:

- `userTable` — users with a `meta` JSON column holding `{ isAdmin, role, live }`
- `postTable` — blog posts and course content; `postContent` is TipTap JSON; `postType` distinguishes `'blog'` from `'course'`
- `videoTable` — HLS/MP4 video metadata
- `videoProcess` — classroom session recordings

Env vars needed: `DATABASE_URL`, `DIRECT_URL` (for migrations). App code reads env vars from `$app/env/private` / `$app/env/public`, and every variable must be declared in `src/env.ts`. Google Meet classroom features also require `SERVICE_CLIENT_EMAIL`, `SERVICE_PRIVATE_KEY`, `SERVICE_SUBJECT`, and `PUBSUB_TOPIC` (Google Cloud Pub/Sub topic for recording events). Image uploads require `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, and `R2_PUBLIC_URL` (optional at startup; uploads return 503 without them).

### Routes and API

Page routes under `src/routes/` follow SvelteKit file conventions (`+page.svelte`, `+page.server.ts`, `+layout.server.ts`). Server-side data loading uses Prisma directly — there is no separate backend service.

API endpoints at `src/routes/api/` handle mutations (blog CRUD, image processing, classroom management). They use `event.locals.user` (populated by `hooks.server.ts`) for auth — do not re-decode the JWT cookie in handlers.

### Content and Media

- **Rich text:** TipTap editor (`src/lib/components/TipTap.svelte`). Content stored and retrieved as TipTap JSON. Use `TipTapRender.svelte` or `TipTapView.svelte` to display it.
- **Video:** Video.js 10 (`@videojs/html`), with `<hlsjs-video>` for HLS. `Player.svelte` loads the custom elements client-side in `onMount`. `src/lib/utils.ts` builds MP4/HLS sources; MP4s have no quality menu, so `pickVideoSrc` picks one from the player width × pixel ratio. Playback position is saved to `localStorage` by `Player.svelte` (Video.js doesn't yet).
- **Images:** `/api/processImage` resizes to WebP with `sharp`, uploads to Cloudflare R2 (`src/lib/server/storage.ts`) and returns the public URL, which is what `postPicture` and TipTap image nodes store. Keys are content hashes. `src/lib/server/imageStore.ts` holds the R2 logic with no SvelteKit imports so `scripts/migrate-images-to-r2.ts` can share it.

### Imports and config

Import from `src/lib` with the `#lib/...` subpath alias (declared in `package.json` `imports`; add `.js` for TS modules, e.g. `#lib/server/db.js`). SvelteKit config lives in the `sveltekit({...})` plugin in `vite.config.ts` — there is no `svelte.config.js`.

### Stores

`src/lib/store.ts` exports two stores:

- `darkTheme` — boolean, persisted to localStorage
- `toastsList` — array of toast notifications consumed by `ToastNotify.svelte`

### Styling

Tailwind CSS 4, configured in CSS in `src/app.css` (there is no `tailwind.config.*`; it runs via `@tailwindcss/vite`). Dark mode uses the class strategy (`@custom-variant dark`). Custom brand colors are in `@theme`: `blue-light-key` (#41bfd0), `blue-dark-key` (#1e3d59), `green-light-key` (#60ceb0). No semicolons, single quotes, 100-char print width (see `.prettierrc`).
