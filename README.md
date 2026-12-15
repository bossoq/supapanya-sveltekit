# Supapanya SvelteKit

[![CI](https://github.com/bossoq/supapanya-sveltekit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/bossoq/supapanya-sveltekit/actions/workflows/ci.yml)

A full-stack web application for content management, video streaming, and online classroom delivery.

## Stack

- **SvelteKit 3 + Svelte 5** with TypeScript
- **PostgreSQL** via Prisma ORM
- **Tailwind CSS** with dark mode support
- **TipTap** rich text editor
- **Video.js 10 + hls.js** for video playback
- **Vitest** for unit and component testing
- **JWT** authentication with HTTP-only cookies

## Setup

```bash
# Install dependencies
pnpm install

# Configure environment variables
cp .env.example .env  # then fill in values

# Run database migrations
pnpm exec prisma migrate dev

# Start development server
pnpm dev
```

## Environment Variables

| Variable               | Description                                                    |
| ---------------------- | -------------------------------------------------------------- |
| `DATABASE_URL`         | PostgreSQL connection string                                   |
| `DIRECT_URL`           | PostgreSQL direct connection (for migrations)                  |
| `JWT_SECRET`           | Secret key for signing JWT tokens (32+ characters)             |
| `SERVICE_CLIENT_EMAIL` | Google service account email (for Google Meet)                 |
| `SERVICE_PRIVATE_KEY`  | Google service account private key                             |
| `SERVICE_SUBJECT`      | Google Workspace user to impersonate                           |
| `PUBSUB_TOPIC`         | Google Cloud Pub/Sub topic for Meet recording events           |
| `R2_ACCOUNT_ID`        | Cloudflare account ID (for image uploads)                      |
| `R2_ACCESS_KEY_ID`     | R2 API token access key ID                                     |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret access key                                 |
| `R2_BUCKET`            | R2 bucket name                                                 |
| `R2_PUBLIC_URL`        | Public base URL of the bucket (custom domain or r2.dev)        |
| `VOD_SIGNING_SECRET`   | Optional: signs video URLs (must match the video host's nginx) |

## Commands

```bash
pnpm dev          # Start development server
pnpm build        # Production build
pnpm preview      # Preview production build
pnpm check        # Type-check
pnpm lint         # Check formatting and linting
pnpm format       # Auto-fix formatting
pnpm test         # Run unit tests with Vitest
pnpm test:watch   # Run tests in watch mode
```

## Testing & CI

- **Unit Testing**: Powered by Vitest and JSDOM. Tests are located alongside source files (e.g., `*.test.ts`).
- **CI Workflow**: A GitHub Actions workflow (`ci.yml`) automatically runs linting, type-checking, tests, and builds on every push to `main` or `master`.

## Features

- **Blog** — CRUD with rich text editor (TipTap), image upload and processing
- **Courses** — Rich content delivery with video playlists
- **Video on Demand** — HLS and MP4 streaming with multi-resolution support
- **Live Classroom** — Session recording and participant tracking
- **Authentication** — Role-based access (admin / user) with bcrypt password hashing
- **Dark Mode** — Persisted to localStorage
