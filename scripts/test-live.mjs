import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { banks } from "../lib/banks.ts";
import { defaults, fetchModels, runBenchmark, validate } from "../lib/benchmark.ts";

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

// Explicit local test only. Never import this file into the site or print raw API responses.
async function main() {
  const [option, extra] = process.argv.slice(2);
  if (extra || (option?.startsWith("-") && option !== "--models")) {
    return fail("请使用 npm run test:live -- [模型 ID 或 --models]");
  }
  const env = parseEnv(readFileSync(new URL("../.env", import.meta.url), "utf8"));
  const config = {
    baseUrl: env.OPENAI_BASE_URL?.trim() ?? "",
    apiKey: env.OPENAI_API_KEY?.trim() ?? "",
    model: option || env.OPENAI_MODEL || defaults.model,
  };
  const issue = Object.values(validate(config))[0];
  if (issue) return fail(issue);

  const { signal } = new AbortController();
  if (option === "--models") {
    const result = await fetchModels(config, signal);
    if (!result.models) return fail(result.error);
    console.log(JSON.stringify({ count: result.models.length, models: result.models }, null, 2));
    return;
  }

  const bank = banks[0];
  const question = bank.questions.find((item) => item.id === "decimal");
  if (!question) return fail("经典题库中缺少小数比较题");
  const report = await runBenchmark(config, bank, [question], signal, () => {});
  const [result] = report.results;
  console.log(JSON.stringify({
    protocol: report.protocol,
    model: report.model,
    returnedModel: result.returnedModel,
    question: question.title,
    status: result.status,
    durationMs: result.duration,
    tokens: result.tokens,
    error: result.error,
  }, null, 2));
  if (result.status !== "passed") process.exitCode = 1;
}

main().catch((error) => {
  fail(error.code === "ENOENT" ? "请在项目根目录配置 .env 文件" : "实测未完成，请检查本地配置和网络。");
});
