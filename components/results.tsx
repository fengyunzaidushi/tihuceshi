import Image from "next/image";
import { useState } from "react";
import {
  ChartNoAxesColumn, Check, ChevronDown, Download, GitCompareArrows, LoaderCircle, Square, X,
} from "lucide-react";
import { compareResults, summarize, type Report, type Result, type Status } from "@/lib/benchmark";
import { TopicIcon } from "./questions";

const labels: Record<Status, string> = {
  passed: "通过", failed: "未通过", manual: "待评判", error: "请求失败",
  pending: "等待中", running: "测试中", skipped: "已跳过", cancelled: "已停止",
};

function download(report: Report) {
  const json = JSON.stringify({ ...report, summary: summarize(report.results) }, null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.download = `pelican-test-${report.started}.json`;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Drawing({ output }: { output: string }) {
  const [unreadable, setUnreadable] = useState(false);
  const svg = output.match(/<svg\b[\s\S]*?<\/svg>/i)?.[0];
  // Keep untrusted drawings in an image context. Never insert model markup into the DOM.
  if (!svg || unreadable || /<\s*(script|foreignObject|!DOCTYPE|!ENTITY)\b/i.test(svg)) {
    return <p className="error">无法安全预览这幅画，请查看原始回答。</p>;
  }
  const source = svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return (
    <Image unoptimized src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`}
      width={520} height={300} alt="模型绘制的 SVG 图像" className="drawing-view" onError={() => setUnreadable(true)} />
  );
}

type Rate = (id: string, status: "passed" | "failed") => void;

function Comparison({ report, history }: { report: Report; history: Report[] }) {
  const [selected, setSelected] = useState("");
  const options = history
    .filter((other) => other.id !== report.id)
    .map((other) => ({ other, pairs: compareResults(report.results, other.results) }))
    .filter(({ pairs }) => pairs.length);
  if (!options.length) return null;
  const pairs = options.find(({ other }) => other.id === selected)?.pairs;
  const changed = pairs?.filter((p) => p.current !== p.previous);
  return (
    <div className="comparison">
      <label>
        <GitCompareArrows size={17} />同题对比
        <span className="bank-select">
          <select value={pairs ? selected : ""} onChange={(event) => setSelected(event.target.value)} aria-label="选择对照报告">
            <option value="">选择历史报告</option>
            {options.map(({ other, pairs }) => (
              <option value={other.id} key={other.id}>
                {other.host} · {other.model} · {new Date(other.started).toLocaleString("zh-CN", { hour12: false })} · {pairs.length} 题
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </span>
      </label>
      {pairs && (
        <div className="comparison-data">
          <p>共同评分 {pairs.length} 题　当前通过 <strong>{pairs.filter((p) => p.current === "passed").length}</strong> 题　对照通过 <strong>{pairs.filter((p) => p.previous === "passed").length}</strong> 题</p>
          {changed?.length ? changed.map((p) => (
            <p key={p.title}>{p.title}　对照{labels[p.previous]}，当前{labels[p.current]}</p>
          )) : <p>两次的逐题判分一致。</p>}
        </div>
      )}
    </div>
  );
}

function Answer({ result, rate, running }: { result: Result; rate: Rate; running: boolean }) {
  const { status, question, output, duration, tokens, returnedModel, error } = result;
  const manual = question.answer === null;
  return (
    <details className="answer" open={status === "manual" || status === "error"}>
      <summary>
        <TopicIcon question={question} />
        <span className="question-name">{question.title}</span>
        <span className="spacer" />
        {duration != null && <span className="duration">{(duration / 1000).toFixed(2)} s</span>}
        <span className={`state-label ${status}`}>
          {status === "running" && <LoaderCircle size={13} className="spinner" />}
          {labels[status]}
        </span>
        <ChevronDown size={17} className="arrow" />
      </summary>
      <div className="answer-body">
        {error && <p className="error">{error}</p>}
        {status === "skipped" && <p>前序请求失败，为避免重复请求已跳过此题。</p>}
        {output && (
          <>
            <div className="response-meta">
              <span>返回模型　{returnedModel || "未提供"}</span>
              {tokens != null && <span>{tokens} tokens</span>}
            </div>
            {manual ? (
              <>
                <Drawing output={output} />
                <details className="source"><summary>查看原始回答</summary><pre className="content-block">{output}</pre></details>
              </>
            ) : (
              <><h4>模型回答</h4><pre className="content-block">{output}</pre></>
            )}
            <div className="explanation">
              <h4>{manual ? "评判要点" : "参考答案"}</h4>
              {!manual && <code>{question.answer}</code>}
              <p>{question.explanation}</p>
            </div>
            {manual && (
              <div className="rating">
                <button type="button" className="small-button" disabled={running}
                  aria-pressed={status === "passed"} onClick={() => rate(question.id, "passed")}><Check />通过</button>
                <button type="button" className="small-button" disabled={running}
                  aria-pressed={status === "failed"} onClick={() => rate(question.id, "failed")}><X />未通过</button>
                {running && <small>全部请求结束后可评判</small>}
              </div>
            )}
          </>
        )}
        <details className="source"><summary>查看提示词</summary><pre className="content-block">{question.prompt}</pre></details>
      </div>
    </details>
  );
}

export function Results({ report, history, running, rate, stop }: {
  report: Report | null; history: Report[]; running: boolean; rate: Rate; stop: () => void;
}) {
  const results = report?.results || [];
  const { passed, graded, manual, errors, pending, score } = summarize(results);
  const stopped = results.some((r) => r.status === "cancelled");
  const skipped = results.filter((r) => r.status === "skipped").length;
  const progress = `${results.length - pending} / ${results.length}`;
  return (
    <section id="results" className="card results" aria-labelledby="results-title">
      <div className="card-heading">
        <h2 id="results-title"><ChartNoAxesColumn strokeWidth={2.6} />测试结果</h2>
        <span className={`run-status ${running ? "active" : ""}`} role="status">
          {running ? `测试中 ${progress}` : !report ? "等待测试" : stopped ? "已停止" : errors ? "存在错误" : "已完成"}
        </span>
        <div className="spacer" />
        {running ? (
          <button className="small-button" onClick={stop}><Square size={14} />停止测试</button>
        ) : (
          <button className="small-button" disabled={!report} onClick={() => report && download(report)}>
            <Download size={15} />导出报告
          </button>
        )}
      </div>
      {!report ? (
        <div className="blank-results">
          <svg width="66" height="51" viewBox="0 0 66 51" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
            <rect strokeDasharray="3 4" x="6" y="10" width="46" height="33" rx="5" transform="rotate(-10 29 26.5)" />
            <rect x="14" y="9" width="45" height="35" rx="5" fill="var(--card)" />
            <path d="M14 17h45m-39 -4h1m4 0h1M21 31h7l4 -8 6 14 5 -10 3 4h6" />
            <path d="M56 2v3m5 2 2 -2m-1 7h3" stroke="#ffa96c" />
          </svg>
          <p>开始测试后，模型回答和评分将在这里显示</p>
        </div>
      ) : (
        <div key={report.id}>
          <div className="summary-bar">
            <div>
              <div className="report-model">{report.model}<span>{report.host}</span></div>
              <p>{report.bank} · {report.protocol} · {new Date(report.started).toLocaleString("zh-CN", { hour12: false })}</p>
            </div>
            <div className="report-score">
              <strong>{score == null ? "—" : `${score}%`}</strong>
              <div>通过 {passed} / {graded} 道已评分题
                <p>{[manual && `${manual} 题待评判`, errors && `${errors} 题请求失败`, skipped && `${skipped} 题跳过`].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
          </div>
          {!running && <Comparison report={report} history={history} />}
          {results.map((result) => <Answer key={result.question.id} result={result} rate={rate} running={running} />)}
          <p className="footnote">仅已评分题目计入通过率。请结合多次测试和同模型的对照结果判断，单次得分无法确认模型身份。</p>
        </div>
      )}
    </section>
  );
}
