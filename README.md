# Lade file transfer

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

This build is a static demo. Files stay in the browser. Add files, send, open the link, download.

```bash
npm run build
npm start
```

`npm start` serves the `out` folder.

## Deploy

Cloudflare Pages, static export, no backend. Build command `npm run build`, output directory `out`, Node 22.

The old Vercel project, and its Blob and Postgres stores, can be deleted after launch.

[DENYS: how you want people to deploy it, if you care.]

## License

MIT. Copyright Denys Sergushkin.
