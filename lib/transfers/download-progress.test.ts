import assert from "node:assert/strict";
import test from "node:test";

import { downloadDuration, downloadStatus } from "./download-progress.ts";

test("simulated download stays short and grows with size", () => {
  assert.equal(downloadDuration(0), 1000);
  assert.equal(downloadDuration(-20), 1000);
  assert.equal(downloadDuration(Number.NaN), 1000);
  assert.equal(downloadDuration(100_000), 1001);
  assert.equal(downloadDuration(2_000_000), 1020);
  assert.equal(downloadDuration(80_000_000), 1800);
  assert.equal(downloadDuration(512 * 1024 * 1024), 1800);
});

test("download status is announced in quarter steps", () => {
  assert.equal(downloadStatus("notes.txt", 0), "Downloading notes.txt");
  assert.equal(downloadStatus("notes.txt", 24), "Downloading notes.txt");
  assert.equal(downloadStatus("notes.txt", 25), "Downloading notes.txt, 25 percent");
  assert.equal(downloadStatus("notes.txt", 49), "Downloading notes.txt, 25 percent");
  assert.equal(downloadStatus("notes.txt", 50), "Downloading notes.txt, 50 percent");
  assert.equal(downloadStatus("notes.txt", 75), "Downloading notes.txt, 75 percent");
  assert.equal(downloadStatus("notes.txt", 99), "Downloading notes.txt, 75 percent");
  assert.equal(downloadStatus("notes.txt", 100), "Downloaded notes.txt");
  assert.equal(downloadStatus("notes.txt", Number.NaN), "Downloading notes.txt");
});
