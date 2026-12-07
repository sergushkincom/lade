import assert from "node:assert/strict";
import test from "node:test";

import { formatDayTime, noticeExpiryLine } from "./format.ts";

test("notice expiry line uses the transfer timestamp", () => {
  const now = Date.parse("2026-12-07T09:00:00Z");
  const future = new Date(Date.parse("2026-12-14T18:30:00Z")).toISOString();
  const past = new Date(Date.parse("2026-12-01T08:15:00Z")).toISOString();
  assert.equal(noticeExpiryLine(future, now), `Expires ${formatDayTime(future)}`);
  assert.equal(noticeExpiryLine(past, now), `Expired ${formatDayTime(past)}`);
  assert.equal(noticeExpiryLine(new Date(now).toISOString(), now), `Expired ${formatDayTime(new Date(now).toISOString())}`);
  assert.equal(noticeExpiryLine("not-a-date", now), "Expiry time unavailable");
});
