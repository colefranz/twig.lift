# twig.lift

A local-first, browser-only Next.js 16 static-export PWA for logging lifting workouts: a built-in and custom exercise catalog, reusable workout templates, and an active session tracker with working and drop sets. User records live in IndexedDB behind app-owned ports, device settings live in `localStorage`, and there is no backend server in the app path.

## Stack

- Next.js 16 App Router with `output: 'export'` and `trailingSlash: true`
- React 19, MUI 9 + Emotion, Tailwind CSS 4 (mobile-first)
- Zod 4 contracts (`@branz/contracts`) and TanStack Query 5
- `@branz/local-first` for storage, settings, snapshot lifecycle, restore, and backup mechanisms
- Vitest unit/integration tests, Playwright E2E, Service Worker precache, web manifest

## Theme

The MUI dark theme, Quicksand typography, and shared component styling live in `apps/web/src/app/theme.ts`. Palette tokens live in `apps/web/src/lib/theme-colors.ts`; update `primary` and `secondary` there to rebrand the app, and `canvas` to change the web manifest and browser theme color.

## Prerequisites

- Node.js matching `.nvmrc` (`lts/lithium`; root `engines` requires Node 26 or newer)
- npm (used for the workspace lockfile)

Install with `npm ci`. The `@branz/contracts` `prepare` script builds its `dist` on install.

## Routes and data

- `/` shows the landing when signed out and replaces to `/home` (or a pending shared workout route) when signed in.
- `/onboarding` runs the install, account, and finish steps (install only on non-standalone mobile devices, account only when signed out), then replaces to `/home` or the pending shared workout route.
- `/home` lists workout templates, starts or resumes a session, and soft-deletes templates.
- `/create` builds a new workout template; `/create/?share=<code>` opens a shared workout in the builder (`share` is read with `useSearchParams` inside a `Suspense` boundary).
- `/edit?id=<id>` edits a template; the `id` query parameter is read with `useSearchParams` inside a `Suspense` boundary so the statically exported route can hydrate.
- `/active` logs the active session: working sets, drops, and exercise changes.
- `/calendar` shows the completed-session month grid and day session picker.
- `/calendar/session?id=<id>` shows a completed workout; the `id` query parameter is read with `useSearchParams` inside a `Suspense` boundary.
- `/account` renames the account, manages backup/restore and transfer codes, shows install guidance, and signs out.
- Signed-in routes gate on the active identity; signed-out users are redirected to `/`, except a valid `/create/?share=<code>` link, which stashes the code and routes through `/onboarding`.
- IndexedDB database `twig-lift-db` version 1 stores `accounts`, `exercises`, `workoutTemplates`, and `workoutSessions`.
- Account records live in IndexedDB with a unique `byNameKey` index; exercises also have a unique `byNameKey` index.
- The built-in exercise catalog is seeded at storage readiness and seeding is idempotent.
- The active account name is a `localStorage` pointer at `twig-lift.account.v1`; all device keys use the `twig-lift.` namespace (for example `twig-lift.settings.v1` and the onboarding keys).

## Sharing workouts

- A share link has the form `<origin><basePath>/create/?share=<code>`, where `code` is a `twiglift-workout1.` transfer code of the workout name and its exercises (`name` and `trackingType`).
- The Share action in a workout card's menu copies the link to the clipboard.
- Opening the link while signed in prefills the builder: existing catalog exercises keep their local tracking type and unseen exercises are created from the shared payload.
- Opening the link while signed out stashes the code in `sessionStorage` (`twig-lift.pending-shared-workout.v1`) and routes through `/onboarding`; once an account exists the app resumes at the shared create route. Invalid codes show an error without stashing.

## `@branz/local-first` dependency

`@branz/local-first` is consumed from the `0.2.0` GitHub release tarball:

```json
"@branz/local-first": "https://github.com/colefranz/local-first/releases/download/0.2.0/branz-local-first-0.2.0.tgz"
```

The tarball contains the built `dist/`, so installs need no git dependency or SSH/HTTPS URL rewriting. It is package-schema-agnostic and provides storage, settings, snapshot lifecycle, restore, and backup mechanisms only. Domain logic, snapshot shape, storage schema, merge/redaction policy, restore messages, and React wiring stay app-owned in `@branz/contracts` and `apps/web/src/core`.

## Scripts

Run commands from the repository root.

| Command                                         | Purpose                                                                             |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run build`                                 | Builds `@branz/contracts`, then `apps/web` (`next build` + Service Worker manifest) |
| `npm test`                                      | Builds `@branz/contracts` and runs all workspace unit tests                         |
| `npm run test -w web -- <pattern>`              | Focused web unit test by pattern                                                    |
| `npm run test -w @branz/contracts -- <pattern>` | Focused contracts test by pattern                                                   |
| `npx tsc --noEmit -p apps/web/tsconfig.json`    | Web typecheck                                                                       |
| `npm run lint -w web`                           | Web ESLint                                                                          |
| `npm run format:check`                          | Prettier check across the repo                                                      |
| `npm run format`                                | Prettier write                                                                      |
| `npm run test:e2e`                              | Playwright E2E against the built preview                                            |
| `npm run preview -w web`                        | Serve the static export locally                                                     |

Build order matters: `@branz/contracts` builds before `apps/web`, and `npm run build -w web` assumes contracts are already built (root `npm run build` handles both). The static export is written to `apps/web/out`. The preview server serves that directory on `http://localhost:3101` (override with `PREVIEW_PORT` and `PREVIEW_HOST`), including the configured base path.

## GitHub Pages base path

Set `NEXT_PUBLIC_BASE_PATH` (for example `/twig.lift`; empty for root hosting). The value is normalized to a leading slash without trailing slashes and is inlined at build time into Next.js output, the web manifest, Service Worker registration, and Playwright's base URL. **Rebuild after changing it.**

Environment variables are read from `apps/web/.env` by Next.js, the preview server, and Playwright (`loadEnvConfig` in `apps/web/playwright.config.ts` and `apps/web/scripts/serve-export.mjs`). Either pass the variable inline or create a temporary `apps/web/.env` (never commit it):

```sh
NEXT_PUBLIC_BASE_PATH=/twig.lift npm run build
NEXT_PUBLIC_BASE_PATH=/twig.lift npm run preview -w web
NEXT_PUBLIC_BASE_PATH=/twig.lift npm run test:e2e
```

```sh
printf 'NEXT_PUBLIC_BASE_PATH=/twig.lift\n' > apps/web/.env
npm run test:e2e
rm apps/web/.env
```

Playwright's web server builds the contracts and web export and starts the preview server using the same environment, so prefixed E2E runs against the prefixed export. See `.env.example` for the non-secret variables.

## PWA and Service Worker

- Registration is production-only (`process.env.NODE_ENV === 'production'`) in `ServiceWorkerRegistrar`, registering `withBasePath('/sw.js')` with `withBasePath('/')` scope.
- `npm run build -w web` (and root `npm run build`) runs `scripts/generate-sw-manifest.mjs` after `next build`. It scans `out/` (excluding `sw.js`, source maps, and dotfiles), and injects a sorted precache list plus a SHA-256 version over file paths, contents, and the `public/sw.js` template into `out/sw.js`.
- The cache name is `twig-lift-<version>`, so any exported content or template change creates a new cache. Old prefixed caches are deleted on activate, and the new worker calls `skipWaiting` and `clients.claim`.
- Precache responses are fetched with `cache: 'reload'` and validated (`response.ok`) before writing; a precache failure rejects installation without touching the active cache.
- Navigations are network-first with cached route/trailing-slash alias fallback; the scope root falls back to the cached index and other paths to cached `404.html`. Other same-origin scope assets are cache-first. Cross-origin, out-of-scope, and `sw.js` requests are left to the network.
- `apps/web/public/.nojekyll` is copied into the export so GitHub Pages serves the files directly.
- `.github/workflows/deploy-pages.yml` builds with the Pages base path, runs format check, lint, typecheck, and unit tests in the test job, runs Playwright against the prefixed export, and gates deployment on build, test, and E2E.

## Snapshots, backups, and secrets

- Snapshots use `STORAGE_SNAPSHOT_VERSION = 1` and the `storageSnapshotSchema` shape: `version`, `exportedAt`, `exercises`, `workoutTemplates`, and `workoutSessions`.
- Exports include the full exercise catalog, live and tombstoned templates (`deletedAt` non-null), and both active and completed sessions.
- Accounts, identity, and device settings are excluded from snapshots; restoring a backup on another device requires onboarding there first.
- Restore replaces only the gym stores (`exercises`, `workoutTemplates`, `workoutSessions`) atomically in one transaction; account records stay untouched.
- `createSnapshotEngine` from `@branz/local-first/snapshot` owns export timestamping, validation-ceiling orchestration, staged parsing, apply ordering, and applied events; app callbacks in `core/snapshot/snapshot.ts` own schema, merge, key policy, and preview/outcome shapes.
- `createRestoreController` owns restore state and stale-request protection; `hooks/useSnapshotRestore.ts` adapts it to React and `core/snapshot/restore-messages.ts` supplies app-owned messages and error mapping.
- File and clipboard transports declare `carriesSecrets: true`. File backups download as `twig-lift-snapshot.json`; clipboard transport encodes snapshots as `twiglift1.` transfer codes.
- `snapshot.keyPolicy.forTransport(snapshot, capability)` returns the snapshot unchanged when `carriesSecrets` is true. Otherwise it validates with `storageSnapshotSchema` (throwing `InvalidSnapshotError` on failure) and returns a fresh object containing only the exercise, template, and session schema fields, stripping unknown fields without mutating the input.
- Device settings use `localStorage` via `@branz/local-first/settings` and are excluded from snapshots.
- Imported records dated in the future are rejected relative to a clock ceiling; rejected input leaves local data and emitted events unchanged.

## BYOK extension guidance

- Keep API keys in device-local storage outside the `storageSnapshotSchema` allowlist and never in exported snapshots.
- Only transports declaring `carriesSecrets: true` may carry secret-bearing data; non-secret transports receive the allowlisted projection.
- Never commit keys. Do not put secrets in `NEXT_PUBLIC_*` variables, which are public build-time values.
- Wire client-side SDK calls (for example `@google/genai`) browser-only, in client components/effects; the static export has no server route to proxy secrets.

## Sync extension point

There is no built-in sync or backend. Use the headless `reconcile` primitive (`snapshot.reconcile(local, incoming)`) to merge snapshots: it unions records by ID, keeps the newest `updatedAt`, prefers a tombstone on timestamp ties, then breaks remaining ties by canonical JSON lexicographic order. Reconcile retains only the most recently started active session and takes the later `exportedAt`. Applying a remote snapshot replaces the gym stores with `origin: 'remote'` and emits a single `SnapshotAppliedEvent`; providers subscribe once and invalidate caches. Local writes invalidate through `onWrite`, which reacts only to `origin === 'local'`. Any future sync adapter should use these storage ports and primitives without depending on React.
