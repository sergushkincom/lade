<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Lade

Lade is an open-source file transfer app. Read `docs/PROJECT.md` before adding scope.

## Hosting

Cloudflare Pages. This is a static demo with no backend. Files stay in the browser. The old Vercel project, and its Blob and Postgres stores, can be deleted after launch.

## Product

- The public link points at a transfer id in the page hash, never at a raw file URL.
- Downloads and previews read that transfer from this browser. Expiry, password, and the download limit are checked here. A preview does not count as a download.
- There is no API, Blob store, or database. Do not add a route handler, a Worker, or a server action.
- Password and download limit are enforced in the browser. Do not claim encryption or email alerts that the code does not send.
- UI: Geist and Geist Mono, Lucide, the tokens in `app/globals.css`, radii 6 / 10 / 16, 4px spacing. Light and dark. No Motion library. Plain CSS transitions are fine.
- Match the existing screens: desktop shell, mobile send, progress, link ready, download. Do not restyle it into a generic dashboard.

## Working here

- Do not bring in another product's name, copy, screenshots, or assets. Not in code, comments, commits, or docs.
- Do not commit secrets, `.env.local`, or `.data`.
- Commits stay short and plain. Author them as Denys Sergushkin when he asks for that.
- `npm run typecheck`, `npm run lint`, and `npm run build` should pass.
