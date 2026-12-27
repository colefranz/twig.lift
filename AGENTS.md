# test-app — orchestrated build guide

## Stack and architecture

- Static-export, local-first, browser-only Next.js 16 App Router PWA: `output: 'export'`, `trailingSlash: true`, GitHub Pages (`NEXT_PUBLIC_BASE_PATH` prefix handling).
- React 19, MUI 9 + Emotion, Tailwind CSS 4 (Turbopack CSS loader), mobile-first responsive UI.
- Zod 4 contracts; headless core domain modules decoupled from React; browser-local persistence (IndexedDB / `localStorage`) behind storage ports/adapters; TanStack Query 5.
- Optional client-side BYOK integrations (e.g. `@google/genai`), static-friendly transports, Service Worker precache and web manifest PWA tooling.
- No backend server. Never commit secrets or API keys. Do not copy twig.log domain concepts.
- Read `node_modules/next/dist/docs/` before writing Next.js code; this Next.js version differs from older APIs.

## Verification commands (repo root; match actual `package.json` scripts)

- Root build: `npm run build` (workspace builds; web static export lands in `apps/web/out`).
- Lint: `npm run lint -w web`.
- Typecheck: `npx tsc --noEmit -p apps/web/tsconfig.json`
- Unit/integration: `npm test` (builds core packages, runs all workspace Vitest suites). Focused: `npm run test -w web -- <pattern>` or `npm run test -w <pkg> -- <pattern>`.
- E2E: `npm run test:e2e` (Playwright builds and previews the static export).
- If a script or workspace name differs, inspect `package.json` and use the exact equivalent; never weaken checks.

## Engineering rules

- Build from available libraries and existing terminology instead of from scratch.
- Keep interfaces self-contained: no upstream/downstream implementation details in JSDoc; no breadcrumb comments.
- Unit tests cover core happy-path behavior; Playwright covers user flows. Keep the suite lean and deterministic.
- Record only non-obvious invariants in `ARCHITECTURE.md`.
- Tools, network, and git actions are restricted by `opencode.json` and agent permissions; do not attempt workarounds.
