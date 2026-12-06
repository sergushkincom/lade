import assert from "node:assert/strict";
import test from "node:test";

import {
  IMAGE_PREVIEW_BYTES,
  PDF_PREVIEW_BYTES,
  VIDEO_PREVIEW_BYTES,
  accessDecision,
  previewKind,
  previewOffer,
  type AccessInput,
} from "./preview.ts";

test("pdf, short video, and images are preview available", () => {
  assert.equal(previewOffer("application/pdf", 120_000), "preview");
  assert.equal(previewKind("application/pdf", 120_000), "pdf");
  assert.equal(previewKind("application/x-pdf", 120_000), "pdf");
  assert.equal(previewKind("APPLICATION/PDF; charset=binary", 120_000), "pdf");
  assert.equal(previewOffer("video/mp4", 2_000_000), "preview");
  assert.equal(previewKind("video/mp4", 2_000_000), "video");
  assert.equal(previewKind("video/webm", 800_000), "video");
  assert.equal(previewKind('video/mp4; codecs="avc1"', 800_000), "video");
  assert.equal(previewOffer("image/png", 40_000), "preview");
  assert.equal(previewKind("image/jpeg", 40_000), "image");
  assert.equal(previewKind("image/gif", 40_000), "image");
  assert.equal(previewKind("image/webp", 40_000), "image");
});

test("other types and oversized media are download only", () => {
  for (const mime of [
    "text/plain",
    "application/zip",
    "application/octet-stream",
    "image/svg+xml",
    "video/quicktime",
    "application/msword",
  ]) {
    assert.equal(previewOffer(mime, 40_000), "download-only");
    assert.equal(previewKind(mime, 40_000), null);
  }
  assert.equal(previewOffer("application/pdf", PDF_PREVIEW_BYTES), "download-only");
  assert.equal(previewOffer("video/mp4", VIDEO_PREVIEW_BYTES), "download-only");
  assert.equal(previewOffer("image/png", IMAGE_PREVIEW_BYTES), "download-only");
  assert.equal(previewOffer("video/webm", 0), "download-only");
});

function gate(overrides: Partial<AccessInput> = {}) {
  const now = Date.parse("2026-06-01T12:00:00.000Z");
  return accessDecision({
    mode: "preview",
    status: "ready",
    expiresAt: "2026-06-08T12:00:00.000Z",
    now,
    fileReady: true,
    passwordOk: true,
    downloadLimit: 3,
    downloadCount: 0,
    kind: "pdf",
    ...overrides,
  });
}

test("preview is available when password, expiry, and download limit pass", () => {
  assert.deepEqual(gate(), { ok: true });
  assert.deepEqual(gate({ mode: "download", kind: null }), { ok: true });
});

test("password, expiry, and download limit block preview", () => {
  const password = gate({ passwordOk: false });
  assert.equal(password.ok, false);
  if (!password.ok) assert.equal(password.code, "password");

  const expired = gate({ status: "expired" });
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.code, "expired");

  const past = gate({ expiresAt: "2026-05-01T12:00:00.000Z" });
  assert.equal(past.ok, false);
  if (!past.ok) assert.equal(past.code, "expired");

  const limit = gate({ downloadCount: 3 });
  assert.equal(limit.ok, false);
  if (!limit.ok) {
    assert.equal(limit.code, "limit");
    assert.equal(limit.status, 403);
  }

  const downloadLimited = gate({ mode: "download", kind: null, downloadCount: 3 });
  assert.equal(downloadLimited.ok, false);
  if (!downloadLimited.ok) assert.equal(downloadLimited.code, "limit");
});

test("a type that is download only cannot be previewed", () => {
  const blocked = gate({ kind: null });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.code, "unsupported");
    assert.match(blocked.message, /download/i);
  }
});
