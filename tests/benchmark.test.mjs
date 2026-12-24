import { test } from "node:test";
import assert from "node:assert/strict";
import { banks, topics } from "../lib/banks.ts";
import { compareResults, endpointFor, grade, runBenchmark, summarize, validate } from "../lib/benchmark.ts";

const config = { baseUrl: "https://relay.example/v1", apiKey: "fake-test-value", model: "gpt-6.1" };
const bank = banks[0];
const [drawing, logic, math] = bank.questions;
const run = (questions, signal = new AbortController().signal, update = () => {}) =>
  runBenchmark(config, bank, questions, signal, update);

function textResponse(text, model = "returned") {
  return Response.json({
    status: "completed", model, usage: { total_tokens: 17 },
    output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text }] }],
  });
}

test("each version has unique prompts and a question per skill", () => {
  const all = banks.flatMap((b) => b.questions);
  assert.equal(new Set(all.map((q) => q.id)).size, all.length);
  assert.equal(new Set(all.map((q) => q.prompt)).size, all.length);
  for (const b of banks) {
    assert.deepEqual(b.questions.map((q) => q.topic).sort(), Object.keys(topics).sort());
    for (const q of b.questions) assert.equal(q.answer === null, q.topic === "drawing");
  }
});

test("uses Responses for roots, base paths, full endpoints and old saved chat URLs", () => {
  for (const path of ["", "/v1///", "/v1/chat/completions/", "/v1/models", "/v1/responses/"]) {
    assert.equal(endpointFor("https://relay.example" + path).href, "https://relay.example/v1/responses");
  }
  assert.equal(endpointFor("http://127.0.0.1:5100/api/").pathname, "/api/responses");
  assert.equal(endpointFor(" https://relay.example/openai/v1 ").pathname, "/openai/v1/responses");
});

test("invalid or insecure configuration produces no request", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", () => { throw new Error("unexpected request"); });
  for (const url of ["", "relay.example", "http://relay.example", "https://name:pw@relay.example", "https://relay.example/?key=x", "https://relay.example/#tail", "file:///v1", "http://localhost.example"]) {
    assert.equal(endpointFor(url), null);
    await assert.rejects(runBenchmark({ ...config, baseUrl: url }, bank, [math], new AbortController().signal, () => {}));
  }
  assert.ok(validate({ ...config, apiKey: " " }).apiKey);
  assert.ok(validate({ ...config, model: " " }).model);
  for (const invalid of [
    { ...config, baseUrl: config.baseUrl + config.apiKey },
    { ...config, baseUrl: config.baseUrl + "/key%2Bvalue", apiKey: "key+value" },
    { ...config, model: config.model + config.apiKey },
  ]) {
    await assert.rejects(runBenchmark(invalid, bank, [math], new AbortController().signal, () => {}));
  }
  assert.equal(mock.mock.callCount(), 0);
});

test("strict grading with outer whitespace allowed, excluding errors and manual answers", () => {
  assert.equal(grade(drawing, "svg"), "manual");
  assert.equal(grade(logic, "  乙\n"), "passed");
  assert.equal(grade(logic, "答案是乙"), "failed");
  assert.equal(grade(math, "9.90"), "failed");
  const statuses = ["passed", "manual", "failed", "error", "passed", "skipped", "cancelled"];
  assert.deepEqual(summarize(statuses.map((status) => ({ status }))),
    { graded: 3, passed: 2, manual: 1, errors: 1, pending: 0, score: 67 });
  assert.equal(summarize([{ status: "error" }]).score, null);
});

test("only sends selected prompts directly and never includes a key in the report", async (t) => {
  const replies = ["乙", "9.11", "<svg/>"];
  const sent = [];
  const updates = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const body = JSON.parse(init.body);
    sent.push(body.input);
    assert.equal(url.href, "https://relay.example/v1/responses");
    assert.equal(init.method, "POST");
    assert.equal(init.headers.Authorization, "Bearer " + config.apiKey);
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(body.messages, undefined);
    assert.equal(body.store, false);
    assert.equal(body.stream, false);
    assert.equal(body.model, config.model);
    return textResponse(replies.shift());
  });
  const chosen = [logic, math, drawing];
  const report = await run(chosen, undefined, (progress) => updates.push(progress));
  assert.equal(report.protocol, "Responses");
  assert.deepEqual(sent, chosen.map((q) => q.prompt));
  assert.deepEqual(updates[0].results.map((r) => r.status), ["running", "pending", "pending"]);
  assert.deepEqual(report.results.map((r) => r.status), ["passed", "failed", "manual"]);
  assert.equal(report.results[0].tokens, 17);
  assert.equal(report.results[1].returnedModel, "returned");
  assert.equal(JSON.stringify(updates).includes(config.apiKey), false);
});

test("redacts a key echoed in a response or model name", async (t) => {
  t.mock.method(globalThis, "fetch", async () => textResponse("echo " + config.apiKey, config.apiKey));
  const report = await run([logic]);
  assert.equal(JSON.stringify(report).includes(config.apiKey), false);
  assert.equal(report.results[0].output, "echo [已隐藏]");
});

test("401 stops the queue and does not persist the response body", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () => new Response(config.apiKey, { status: 401 }));
  const report = await run([drawing, logic, math]);
  assert.equal(mock.mock.callCount(), 1);
  assert.deepEqual(report.results.map((r) => r.status), ["error", "skipped", "skipped"]);
  assert.match(report.results[0].error, /401/);
  assert.equal(JSON.stringify(report).includes(config.apiKey), false);
});

test("malformed JSON, missing content and network errors are not grading failures", async (t) => {
  const responses = [new Response("<html>bad route</html>"), Response.json({ output: [] })];
  t.mock.method(globalThis, "fetch", async () => {
    if (responses.length) return responses.shift();
    throw new TypeError("network error");
  });
  for (const message of [/JSON/, /文本回答/, /CORS/]) {
    const report = await run([math]);
    assert.match(report.results[0].error, message);
    assert.equal(summarize(report.results).graded, 0);
  }
});

test("stopping a test aborts the active request and the remaining queue", async (t) => {
  const control = new AbortController();
  const mock = t.mock.method(globalThis, "fetch", async (_, init) => {
    control.abort();
    init.signal.throwIfAborted();
  });
  const report = await run([logic, math], control.signal);
  assert.equal(mock.mock.callCount(), 1);
  assert.deepEqual(report.results.map((r) => r.status), ["cancelled", "cancelled"]);
});

test("accepts a full Responses URL and reads only assistant output text", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url.pathname, "/v1/responses");
    assert.deepEqual(JSON.parse(init.body), {
      model: config.model, input: math.prompt, store: false, stream: false,
    });
    return Response.json({ output: [
      { type: "reasoning", summary: [] },
      { type: "message", role: "user", content: [{ type: "output_text", text: "ignored" }] },
      { type: "message", role: "assistant", content: [{ type: "output_text", text: "9." }, { type: "output_text", text: "9" }] },
    ] });
  });
  const report = await runBenchmark({ ...config, baseUrl: "https://relay.example/v1/responses/" },
    bank, [math], new AbortController().signal, () => {});
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(report.protocol, "Responses");
  assert.equal(report.results[0].status, "passed");
});

test("incomplete responses do not influence the score", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    status: "incomplete", output_text: "9.9",
  }));
  const report = await run([math]);
  assert.equal(report.results[0].status, "error");
  assert.equal(summarize(report.results).score, null);
});

test("supports flattened Responses text and never retries a legacy chat endpoint", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ status: "completed", output_text: "9.9" }));
  const report = await runBenchmark({ ...config, baseUrl: "https://relay.example/v1/chat/completions" },
    bank, [math], new AbortController().signal, () => {});
  assert.equal(report.results[0].status, "passed");
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(mock.mock.calls[0].arguments[0].pathname, "/v1/responses");
});

test("comparison uses graded, matching prompts and reference answers on both sides", () => {
  const previous = [
    { question: logic, status: "passed" },
    { question: math, status: "passed" },
    { question: drawing, status: "manual" },
  ];
  const current = [
    { question: drawing, status: "passed" },
    { question: logic, status: "failed" },
    { question: math, status: "error" },
    { question: { ...math, prompt: "changed" }, status: "passed" },
    { question: { ...math, answer: "new" }, status: "passed" },
  ];
  assert.deepEqual(compareResults(current, previous), [
    { title: logic.title, current: "failed", previous: "passed" },
  ]);
});

test("the testing site itself is never a valid relay destination", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", () => { throw new Error("unexpected request"); });
  globalThis.location = new URL("https://relay.example/");
  try {
    assert.match(validate(config).baseUrl, /本站/);
    await assert.rejects(run([logic]));
    assert.equal(mock.mock.callCount(), 0);
  } finally {
    delete globalThis.location;
  }
});
