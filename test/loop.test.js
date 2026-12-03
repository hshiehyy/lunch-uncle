import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { runLoop } from "../src/loop.js";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const env = {
  OPENCODE_API_KEY: "test",
  LLM_BASE_URL: "https://llm.test/v1",
  LLM_MODEL: "test-model",
};

function modelReply(message) {
  return new Response(JSON.stringify({ choices: [{ message }] }), {
    headers: { "content-type": "application/json" },
  });
}

test("food questions reach the model instead of the canned reply", async () => {
  let modelCalls = 0;
  globalThis.fetch = async () => {
    modelCalls++;
    return modelReply({ role: "assistant", content: "Go eat chicken rice." });
  };

  const reply = await runLoop([], "where to eat lunch?", env);
  assert.equal(reply, "Go eat chicken rice.");
  assert.equal(modelCalls, 1);
});

test("a missing Places key does not block the model", async () => {
  globalThis.fetch = async () =>
    modelReply({ role: "assistant", content: "Bring umbrella." });

  const reply = await runLoop([], "will it rain?", env);
  assert.equal(reply, "Bring umbrella.");
});

test("loop stops after MAX_ROUNDS when the model keeps calling tools", async () => {
  let modelCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).startsWith(env.LLM_BASE_URL)) {
      modelCalls++;
      return modelReply({
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: `call_${modelCalls}`,
            type: "function",
            function: { name: "unknown_tool", arguments: "{}" },
          },
        ],
      });
    }
    throw new Error(`unexpected fetch ${url}`);
  };

  const reply = await runLoop([], "hi", env);
  assert.match(reply, /too many times/);
  assert.equal(modelCalls, 8);
});

test("unset LLM_BASE_URL / LLM_MODEL fails with a clear message", async () => {
  await assert.rejects(
    runLoop([], "hi", { OPENCODE_API_KEY: "test" }),
    /LLM_BASE_URL and LLM_MODEL are not set/,
  );
});
