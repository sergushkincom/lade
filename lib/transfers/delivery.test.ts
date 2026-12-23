import assert from "node:assert/strict";
import test from "node:test";

import { submitLabel } from "./delivery.ts";

test("the phone button matches the chosen delivery", () => {
  assert.equal(submitLabel("email"), "Send transfer");
  assert.equal(submitLabel("link"), "Create link");
});
