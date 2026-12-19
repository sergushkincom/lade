import assert from "node:assert/strict";
import test from "node:test";

import { MAX_FILE_BYTES } from "./limits.ts";
import { previewKind, previewOffer } from "./preview.ts";
import { createSamplePack } from "./sample-pack.ts";

test("sample pack builds three client files the composer can take", async () => {
  const files = createSamplePack();
  assert.equal(files.length, 3);
  assert.deepEqual(
    files.map((file) => file.name),
    ["northline-mark.png", "northline-print-spec.pdf", "northline-handoff.json"],
  );

  const names = new Set(files.map((file) => file.name.toLowerCase()));
  assert.equal(names.size, files.length);

  for (const file of files) {
    assert.ok(file instanceof File);
    assert.ok(file.size > 0);
    assert.ok(file.size <= MAX_FILE_BYTES);
  }

  const [mark, spec, handoff] = files;
  assert.equal(mark.type, "image/png");
  assert.equal(spec.type, "application/pdf");
  assert.equal(handoff.type, "application/json");

  const png = new Uint8Array(await mark.arrayBuffer());
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

  const pdf = new TextDecoder().decode(await spec.arrayBuffer());
  assert.match(pdf, /^%PDF-1\.4/);
  assert.match(pdf, /Northline/);
  assert.match(pdf, /%%EOF\s*$/);

  const payload = JSON.parse(await handoff.text()) as { client: string; files: { name: string }[] };
  assert.equal(payload.client, "Northline");
  assert.deepEqual(
    payload.files.map((file) => file.name),
    ["northline-mark.png", "northline-print-spec.pdf"],
  );
});

test("sample pack moves from compose into recipient preview", () => {
  const files = createSamplePack();
  const scanning = files.map((file) => ({ name: file.name, status: "scanning" as const, size: file.size }));
  const ready = scanning.map((file) => ({ ...file, status: "ready" as const }));

  assert.equal(ready.length, 3);
  assert.ok(ready.every((file) => file.status === "ready" && file.size > 0));

  const [mark, spec, handoff] = files;
  assert.equal(previewKind(mark.type, mark.size), "image");
  assert.equal(previewOffer(mark.type, mark.size), "preview");
  assert.equal(previewKind(spec.type, spec.size), "pdf");
  assert.equal(previewOffer(spec.type, spec.size), "preview");
  assert.equal(previewKind(handoff.type, handoff.size), null);
  assert.equal(previewOffer(handoff.type, handoff.size), "download-only");
});
