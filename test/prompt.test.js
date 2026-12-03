import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSystemPrompt } from "../src/prompt.js";

test("system prompt is identical across calls so it can be cached", async () => {
  const first = buildSystemPrompt();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(buildSystemPrompt(), first);
  assert.doesNotMatch(first, /Request [0-9a-f-]{36}/);
  assert.match(first, /^You are Lunch Uncle/);
});
