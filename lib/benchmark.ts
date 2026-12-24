import type { Bank, Question } from "./banks";

export const modelNames = ["gpt-5.6", "gpt-6.0", "gpt-6.1", "gpt-6.2", "gpt-6.3"];
export const defaults = { baseUrl: "", apiKey: "", model: modelNames[0] };
export type Config = typeof defaults;

export type Status = "pending" | "running" | "passed" | "failed" | "manual" | "error" | "skipped" | "cancelled";
export type Result = {
  question: Question;
  status: Status;
  output?: string;
  error?: string;
  duration?: number;
  returnedModel?: string;
  tokens?: number;
};

export type Report = {
  id: string;
  started: number;
  bank: string;
  protocol: "Chat Completions" | "Responses";
  host: string;
  model: string;
  results: Result[];
};

export function endpointFor(value: string) {
  const raw = value.trim();
  if (!/^https?:\/\//i.test(raw) || /[?#\\\s]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.username || url.password || (url.protocol !== "https:" && !local)) return null;
    const path = url.pathname.replace(/\/+$/, "") || "/v1";
    url.pathname = /\/(?:chat\/completions|responses)$/.test(path) ? path : path + "/chat/completions";
    return url;
  } catch {
    return null;
  }
}

export function validate(config: Config) {
  const errors: Partial<Record<keyof Config, string>> = {};
  const key = config.apiKey.trim();
  const endpoint = endpointFor(config.baseUrl);
  if (!config.baseUrl.trim()) errors.baseUrl = "请输入中转站的 Base URL";
  else if (!endpoint)
    errors.baseUrl = "请使用 HTTPS 地址，不要包含账号、查询参数或锚点";
  else if (typeof location !== "undefined" && endpoint.origin === location.origin)
    errors.baseUrl = "请填写中转站地址，不能向本站发送 API Key";
  if (!key) errors.apiKey = "请输入 API Key";
  else if (!/^[\x21-\x7e]+$/.test(key)) errors.apiKey = "密钥不能包含空格或非英文符号";
  if (!config.model.trim()) errors.model = "请输入中转站提供的模型 ID";
  if (key && !errors.apiKey) {
    if (config.baseUrl.includes(key) || config.baseUrl.includes(encodeURIComponent(key))) {
      errors.baseUrl = "地址中含有 API Key，请移除后再测试";
    }
    if (config.model.includes(key)) errors.model = "请从模型 ID 中移除 API Key";
  }
  return errors;
}

export function grade(question: Question, output: string): Status {
  if (question.answer === null) return "manual";
  return output.trim() === question.answer ? "passed" : "failed";
}

export function summarize(results: Result[]) {
  const count = (status: Status) => results.filter((r) => r.status === status).length;
  const passed = count("passed");
  const graded = passed + count("failed");
  const manual = count("manual");
  const errors = count("error");
  const pending = count("pending") + count("running");
  return { passed, graded, manual, errors, pending, score: graded ? Math.round(100 * passed / graded) : null };
}

export function compareResults(current: Result[], previous: Result[]) {
  const graded = (r: Result) => r.status === "passed" || r.status === "failed";
  return current.filter(graded).flatMap(({ question, status }) => {
    const match = previous.find((r) => graded(r) && r.question.prompt === question.prompt &&
      r.question.answer === question.answer);
    return match ? [{ title: question.title, current: status, previous: match.status }] : [];
  });
}

function readOutput(items: unknown) {
  if (!Array.isArray(items)) return "";
  const text: string[] = [];
  for (const item of items) {
    if (item?.type !== "message" || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (part?.type === "output_text" && typeof part.text === "string") text.push(part.text);
    }
  }
  return text.join("");
}

function httpError(status: number) {
  const messages: Record<number, string> = {
    400: "请求参数不被支持，请确认模型 ID 和接口协议。",
    401: "认证失败，请检查 API Key 是否正确或已过期。",
    402: "账户余额不足，请检查中转站额度。",
    403: "无权访问，请检查密钥权限和模型访问范围。",
    404: "找不到接口或模型，请检查 Base URL 和模型 ID。",
    429: "请求频率或用量超过限制，请稍后再试。",
  };
  return `HTTP ${status} · ${messages[status] ?? "中转站请求失败，请检查服务状态。"}`;
}

async function ask(endpoint: URL, config: Config, question: Question, stop: AbortSignal) {
  const key = config.apiKey.trim();
  const responses = endpoint.pathname.endsWith("/responses");
  const input = responses
    ? { input: question.prompt, store: false }
    : { messages: [{ role: "user", content: question.prompt }] };
  const clean = (text: string) => text.replaceAll(key, "[已隐藏]");
  const timeout = AbortSignal.timeout(90_000);
  const signal = AbortSignal.any([stop, timeout]);
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  const failure = (error: string, halt = true) => ({
    result: { question, status: "error" as const, error, duration: elapsed() }, halt,
  });
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ model: config.model.trim(), ...input, stream: false }),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal,
    });
    if (!response.ok) return failure(httpError(response.status), response.status < 500);
    const data = await response.json();
    const choice = data?.choices?.[0];
    if (data?.error) return failure("接口返回错误，请检查模型权限和中转站状态。");
    if (data?.status === "incomplete" || choice?.finish_reason === "length") {
      return failure("模型回答被截断，本题不计分。", false);
    }
    const message = responses ? readOutput(data?.output) : choice?.message?.content;
    if (typeof message !== "string" || !message.trim()) {
      return failure("没有收到文本回答，请核对接口路径和模型是否支持非流式响应。");
    }
    const output = clean(message.trim());
    const tokens = data.usage?.total_tokens;
    const result: Result = {
      question,
      output,
      status: grade(question, output),
      duration: elapsed(),
      returnedModel: typeof data.model === "string" ? clean(data.model).slice(0, 160) : undefined,
      tokens: Number.isSafeInteger(tokens) && tokens >= 0 ? tokens : undefined,
    };
    return { result, halt: false };
  } catch (error) {
    if (stop.aborted) return { result: { question, status: "cancelled" as const }, halt: true };
    if (timeout.aborted) return failure("请求超过 90 秒，请检查网络或更换模型。");
    if (error instanceof SyntaxError) return failure("接口未返回有效 JSON，请检查 Base URL 和接口协议。");
    return failure("无法连接，请检查地址和网络，并确认中转站允许跨域请求（CORS）且无需重定向。");
  }
}

// Each prompt gets a fresh conversation. Only sanitized, displayable fields enter a report.
export async function runBenchmark(
  config: Config,
  bank: Bank,
  questions: Question[],
  stop: AbortSignal,
  update: (report: Report) => void,
) {
  const endpoint = endpointFor(config.baseUrl);
  if (!endpoint || Object.keys(validate(config)).length || !questions.length) {
    throw new Error("测试配置不完整");
  }
  const key = config.apiKey.trim();
  const report: Report = {
    id: crypto.randomUUID(),
    started: Date.now(),
    bank: `${bank.name} ${bank.version}`,
    protocol: endpoint.pathname.endsWith("/responses") ? "Responses" : "Chat Completions",
    host: endpoint.host.replaceAll(key, "[已隐藏]"),
    model: config.model.trim().replaceAll(key, "[已隐藏]"),
    results: questions.map((question) => ({ question, status: "pending" })),
  };
  let halt = false;
  for (const [i, question] of questions.entries()) {
    if (stop.aborted || halt) {
      report.results[i] = { question, status: stop.aborted ? "cancelled" : "skipped" };
      continue;
    }
    report.results[i] = { question, status: "running" };
    update({ ...report, results: [...report.results] });
    const answer = await ask(endpoint, config, question, stop);
    report.results[i] = answer.result;
    halt = answer.halt;
  }
  update(report);
  return report;
}
