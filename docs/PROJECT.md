# Lade

## Goal

A quiet B2B file transfer: collect files, fix the list, upload with progress, hand over a link, let the recipient download. The link points at the transfer, so a file can be replaced later without a new address.

## Audience

Teams that move heavy work between themselves and a client. Design, production, legal. People who do not want an account just to send a folder.

## Done

- Compose a transfer: drop zone, file picker, folders, paste, rename, remove, replace.
- On a phone the files come first, then the letter and the delivery options. The button at the bottom follows the delivery: "Send transfer" for Email, "Create link" for Link.
- Expiry, password, and download limit are checked in the browser. End-to-end encryption and email alerts are switches that are stored, not features that run.
- Upload with progress, pause, and retry. The progress is simulated. Files stay in this browser.
- Link screen with copy, share, and a QR code.
- Recipient page: a fanned deck of the shared files, file list, image preview, one file or a zip, password, and a bar for the time left on the link. The top card can be swiped away. Password-protected shares show file-type icons on the deck, with no previews.
- PDF and short video open on the recipient page. A PDF shows the first pages. A short video plays muted, and stays on a poster until play when motion is reduced. Other types stay download-only. Password, expiry, and the download limit are checked before a preview. A preview does not count as a download.
- Empty and error states: nothing to send, file too large, empty file, duplicate name, link missing, expired, upload failed, cancelled, download limit.
- Link copied, upload done, and link expired show as a toast. It starts as a pill and morphs into a card with that link's expiry time. Reduced motion shows the card with no morph.
- Light and dark theme.
- Transfers page: title, recipients, time left until the link expires, download count, and status. Revoke a link or extend its expiry. Empty when nothing has been sent. The list is whatever this browser has sent.

## Next

- Email when a file is downloaded.
- Real browser encryption, if it stays in the product.
- Resume after the tab is closed.
- Revoke and extend from a browser that does not hold the manage link.
- Accounts, teams, and a simple brand on the download page.

## Constraints

- No accounts in this version. The link is the key. A separate manage link lets the sender replace files.
- Do not copy names, text, screens, or assets from another product. Ideas and mechanics only.
- No secrets in the repo.
- Keep the interface business-like: graphite and paper, one orange, Geist, no decorative motion.
- Demo size limits are on purpose.
- Hosted on Cloudflare Pages at https://lade.sergushkin.dev as a static demo. No backend. The old Vercel project and its stores can be deleted after launch.
