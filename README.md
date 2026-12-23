# Lade file transfer

https://lade.sergushkin.dev

Open-source file transfer for teams that ship heavy work.

[DENYS: a sentence or two in your own words about why this exists.]

You collect files, set how long the link lives, and send a link. The other person downloads from that link. No account.

## Screens

![Send](docs/screenshots/send.png)

![Upload](docs/screenshots/upload.png)

![Link ready](docs/screenshots/link-ready.png)

![Download](docs/screenshots/download.png)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Files stay in the browser. Add files, send, open the link, download. Nothing is uploaded.

## Deploy

Cloudflare Pages, static demo, no backend. Build with `npm run build`. Publish the `out` directory.

The site is https://lade.sergushkin.dev. The old Vercel project and its stores can be deleted after launch.

## License

MIT. Copyright Denys Sergushkin.
