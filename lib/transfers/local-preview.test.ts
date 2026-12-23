import assert from "node:assert/strict";
import test from "node:test";

import { canThumb, localPreviewKind, resolvedMime } from "./local-preview.ts";
import { createSamplePack } from "./sample-pack.ts";

test("sample pack files get image and pdf thumbs, json stays text", () => {
  const [mark, spec, handoff] = createSamplePack();
  assert.equal(localPreviewKind(mark), "image");
  assert.equal(canThumb(mark), true);
  assert.equal(localPreviewKind(spec), "pdf");
  assert.equal(canThumb(spec), true);
  assert.equal(localPreviewKind(handoff), "text");
  assert.equal(canThumb(handoff), false);
});

test("empty mime falls back to the file extension", () => {
  assert.equal(resolvedMime({ type: "", name: "mark.PNG" }), "image/png");
  assert.equal(localPreviewKind({ type: "", name: "spec.pdf", size: 1200 }), "pdf");
  assert.equal(localPreviewKind({ type: "application/octet-stream", name: "notes.json", size: 80 }), "text");
  assert.equal(canThumb({ type: "", name: "clip.mp4", size: 8000 }), false);
});

test("oversized or empty files stay without a local preview", () => {
  assert.equal(localPreviewKind({ type: "image/png", name: "huge.png", size: 8 * 1024 * 1024 }), null);
  assert.equal(localPreviewKind({ type: "application/pdf", name: "book.pdf", size: 0 }), null);
  assert.equal(localPreviewKind({ type: "application/zip", name: "pack.zip", size: 4000 }), null);
});
