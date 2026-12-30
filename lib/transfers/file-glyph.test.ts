import assert from "node:assert/strict";
import test from "node:test";

import { fileGlyph } from "./file-glyph.ts";

test("file glyphs follow mime first, then the extension", () => {
  assert.equal(fileGlyph("image/png", "mark.png"), "image");
  assert.equal(fileGlyph("application/pdf", "spec.pdf"), "pdf");
  assert.equal(fileGlyph("video/mp4", "clip.mp4"), "video");
  assert.equal(fileGlyph("application/zip", "pack.zip"), "archive");
  assert.equal(fileGlyph("application/json", "handoff.json"), "code");
  assert.equal(fileGlyph("text/csv", "rows.csv"), "sheet");
  assert.equal(fileGlyph("text/plain", "notes.txt"), "text");
  assert.equal(fileGlyph("application/octet-stream", "plate-01.tif"), "image");
  assert.equal(fileGlyph("application/octet-stream", "unknown.bin"), "file");
});
