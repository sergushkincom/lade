# Lade file transfer

Open-source file transfer for teams that ship heavy work.

[DENYS: a sentence or two in your own words about why this exists.]

You collect files, set how long the link lives, and send a link. The other person downloads from that link. No account.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

With no keys configured, files stay in a `.data` folder on this machine. That is enough to try the whole path: add files, send, open the link, download.

## Storage

| Variable | What it does |
|---|---|
| `BLOB_READ_WRITE_TOKEN` | Browser uploads go to Vercel Blob. The link still points at the transfer, not at a file. |
| `DATABASE_URL` | Transfer records go to Postgres. Without it, they live in `.data`, or in memory if the disk cannot be written. |

Copy `.env.example` to `.env.local` when you use either.

On a host with no Blob token, files have to pass through the server and stay small (about 4 MB). Locally the cap is 512 MB per file.

[DENYS: how you want people to deploy it, if you care.]

## License

MIT. Copyright Denys Sergushkin.
