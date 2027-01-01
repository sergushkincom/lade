<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Lade

Lade is an open-source file transfer app. Read `docs/PROJECT.md` before adding scope.

## Product

- The public link points at a transfer in this browser, never at a raw file URL.
- Downloads and previews read that local transfer. A preview does not count as a download.
- This is a static demo. Files stay in the browser. There is no API and no storage service.
- Password and download limit are checked in the browser. Do not claim encryption or email alerts that the code does not send.

## Hosting

Cloudflare Pages at https://lade.sergushkin.dev, static demo, no backend. The old Vercel project and its stores can be deleted after launch.
- UI: Geist and Geist Mono, Lucide, the tokens in `app/globals.css`, radii 6 / 10 / 16, 4px spacing. Light and dark. No Motion library. Plain CSS transitions are fine.
- Match the existing screens: desktop shell, mobile send, progress, link ready, download. Do not restyle it into a generic dashboard.

## Working here

- Do not bring in another product's name, copy, screenshots, or assets. Not in code, comments, commits, or docs.
- Do not commit secrets, `.env.local`, or `.data`.
- Commits stay short and plain. Author them as Denys Sergushkin when he asks for that.
- `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run test:e2e` (accessibility, needs the build) should pass.
