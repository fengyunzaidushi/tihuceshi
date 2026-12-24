import { test } from "node:test";
import assert from "node:assert/strict";
import { endpointFor, fetchModels } from "../lib/benchmark.ts";

const credentials = { baseUrl: "https://relay.example/openai/v1", apiKey: "offline-example-key" };
const getModels = (config = credentials) => fetchModels(config, new AbortController().signal);

test("model discovery preserves base paths and replaces the generation endpoint", () => {
  for (const [input, path] of [
    ["https://relay.example", "/v1/models"],
    ["https://relay.example/v1///", "/v1/models"],
    ["https://relay.example/v1/models/", "/v1/models"],
    ["https://relay.example/custom", "/custom/models"],
    ["https://relay.example/custom/v1/chat/completions/", "/custom/v1/models"],
    ["http://127.0.0.1:8100/proxy/v1/responses", "/proxy/v1/models"],
  ]) {
    const endpoint = endpointFor(input, "models");
    assert.equal(endpoint.origin, new URL(input).origin);
    assert.equal(endpoint.pathname, path);
  }
  assert.equal(endpointFor("https://relay.example/v1/models").pathname, "/v1/responses");
});

test("uses only a direct authenticated GET and retains all distinct model IDs", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({
    object: "list",
    data: [
      { id: "gpt-10" }, { id: "gpt-2" }, { id: "other/Model.V1 " },
      { id: "gpt-2" }, { id: " " }, { id: 1 }, null, {}, { id: credentials.apiKey },
    ],
  }));
  const result = await getModels({ ...credentials, model: "" });
  assert.deepEqual(result.models, ["gpt-2", "gpt-10", "other/Model.V1"]);
  assert.equal(mock.mock.callCount(), 1);
  const [url, init] = mock.mock.calls[0].arguments;
  assert.equal(url.href, "https://relay.example/openai/v1/models");
  assert.equal(init.method, "GET");
  assert.equal(init.headers.Authorization, "Bearer " + credentials.apiKey);
  assert.equal(init.body, undefined);
  assert.equal(init.credentials, "omit");
  assert.equal(init.cache, "no-store");
  assert.equal(init.redirect, "error");
  assert.equal(init.referrerPolicy, "no-referrer");
});

test("accepts common alternate lists without treating metadata as models", async (t) => {
  const replies = [{ data: ["A", "B"] }, { models: ["A", { id: "B" }] }, ["A", "B"]];
  t.mock.method(globalThis, "fetch", async () => Response.json(replies.shift()));
  while (replies.length) assert.deepEqual((await getModels()).models, ["A", "B"]);
});

test("invalid credentials and the site origin never receive a discovery request", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", () => { throw new Error("unexpected request"); });
  globalThis.location = new URL("https://pelican.example/");
  try {
    for (const change of [
      { baseUrl: "" }, { apiKey: "" }, { apiKey: "key with spaces" },
      { baseUrl: "https://pelican.example/v1" },
      { baseUrl: "http://relay.example" },
      { baseUrl: credentials.baseUrl + "/" + credentials.apiKey },
    ]) assert.ok((await getModels({ ...credentials, ...change })).error);
    assert.equal(mock.mock.callCount(), 0);
  } finally {
    delete globalThis.location;
  }
});

test("handles empty, malformed, denied and unreachable responses without exposing untrusted details", async (t) => {
  const responses = [
    Response.json({ data: [] }),
    Response.json({ error: { message: credentials.apiKey } }),
    new Response("not JSON"),
    new Response(credentials.apiKey, { status: 401 }),
    new Response(credentials.apiKey, { status: 404 }),
  ];
  t.mock.method(globalThis, "fetch", async () => {
    if (responses.length) return responses.shift();
    throw new Error(credentials.apiKey);
  });
  for (const pattern of [/未获取到/, /未返回模型列表/, /JSON/, /401/, /模型列表接口/, /CORS/]) {
    const result = await getModels();
    assert.match(result.error, pattern);
    assert.ok(!result.error.includes(credentials.apiKey));
  }
});

test("cancels model discovery without retrying", async (t) => {
  const control = new AbortController();
  const mock = t.mock.method(globalThis, "fetch", async (_, init) => {
    control.abort();
    init.signal.throwIfAborted();
  });
  const result = await fetchModels(credentials, control.signal);
  assert.match(result.error, /取消/);
  assert.equal(mock.mock.callCount(), 1);
});
