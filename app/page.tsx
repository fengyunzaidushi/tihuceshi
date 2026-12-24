"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BookOpen, History, Moon, Sun } from "lucide-react";
import { Connection } from "@/components/connection";
import { QuestionList, QuestionPreview } from "@/components/questions";
import { Results } from "@/components/results";
import { Dialog, Guide, HistoryList } from "@/components/dialog";
import { banks, type Bank, type Question } from "@/lib/banks";
import { defaults, runBenchmark, validate, type Config, type Report } from "@/lib/benchmark";
import {
  readConnection, readDarkMode, readHistory, saveConnection, saveDarkMode, saveHistory, saveReport,
} from "@/lib/storage";

type Overlay = "guide" | "history" | Question | null;

function showResults() {
  requestAnimationFrame(() => {
    document.getElementById("results")?.scrollIntoView({ block: "start" });
  });
}

const subscribe = () => () => {};

export default function Home() {
  // Keep the server snapshot free of browser-only values through hydration.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [connection, setConfig] = useState(readConnection);
  const config = hydrated ? connection : defaults;
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [bank, setBank] = useState(banks[0]);
  const [selected, setSelected] = useState(() => bank.questions.map((q) => q.id));
  const [report, setReport] = useState<Report | null>(null);
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<Report[]>([]);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [dark, setDark] = useState(readDarkMode);
  const [notice, setNotice] = useState("");
  const active = useRef<AbortController | null>(null);
  const keyTarget = useRef(connection.baseUrl);
  const invalidField = useRef("");

  useEffect(() => () => active.current?.abort(), []);

  // Focus once on validation, before the next input event or paste can arrive.
  useLayoutEffect(() => {
    if (!invalidField.current) return;
    document.getElementById(invalidField.current)?.focus();
    invalidField.current = "";
  }, [errors]);

  function changeBank(next: Bank) {
    setBank(next);
    setSelected(next.questions.map((q) => q.id));
  }

  function update(field: keyof Config, value: string) {
    const next = { ...config, [field]: value };
    if (field === "baseUrl" && keyTarget.current && keyTarget.current !== value) {
      next.apiKey = "";
      keyTarget.current = "";
      setNotice("已更换接口地址，请重新填写密钥。");
    }
    if (field === "baseUrl" || field === "apiKey") saveConnection();
    if (field === "apiKey") setNotice("");
    setConfig(next);
    setErrors({ ...errors, [field]: undefined });
  }

  function reset() {
    keyTarget.current = "";
    setConfig(defaults);
    setErrors({});
    setNotice(saveConnection() ? "" : "浏览器存储不可用，请关闭标签页以清除会话。");
  }

  async function start(questions: Question[]) {
    if (active.current || !questions.length) return;
    setOverlay(null);
    const issues = validate(config);
    setErrors(issues);
    invalidField.current = Object.keys(issues)[0] || "";
    if (invalidField.current) return;
    const controller = new AbortController();
    active.current = controller;
    setHistory(readHistory());
    keyTarget.current = config.baseUrl;
    setNotice(saveConnection(config) ? "" : "会话存储不可用，刷新后需重新填写接口配置。");
    setRunning(true);
    try {
      const task = runBenchmark(config, bank, questions, controller.signal, setReport);
      showResults();
      const finished = await task;
      if (!saveReport(finished)) setNotice("报告未能写入浏览器存储，请导出报告后再离开页面。");
    } catch {
      setNotice("未能启动测试，请检查浏览器是否支持当前页面，建议使用 HTTPS 或 localhost。");
    } finally {
      active.current = null;
      setRunning(false);
    }
  }

  function rate(id: string, status: "passed" | "failed") {
    if (!report || running) return;
    const updated = { ...report, results: report.results.map((r) => r.question.id === id ? { ...r, status } : r) };
    setReport(updated);
    if (!saveReport(updated)) setNotice("浏览器未能保存评分，请导出报告。");
  }

  function remove(id: string) {
    const next = readHistory().filter((r) => r.id !== id);
    if (!saveHistory(next)) {
      setNotice("无法删除，请检查浏览器存储权限。");
      return;
    }
    setHistory(next);
    if (report?.id === id) setReport(null);
  }

  const stop = () => active.current?.abort();
  const single = (question: Question) => start([question]);
  const close = () => setOverlay(null);

  return (
    <div className="app" data-theme={hydrated && dark ? "dark" : "light"}>
      <header className="site-header">
        <div className="wrap header-inner">
          <div className="brand">
            <Image src="/icon.svg" width={44} height={40} alt="" loading="eager" unoptimized />
            <span>鹈鹕测试</span><span className="english">Pelican Test</span>
          </div>
          <nav aria-label="工具">
            <button type="button" disabled={running} aria-label="历史记录"
              onClick={() => { setHistory(readHistory()); setOverlay("history"); }}>
              <History size={18} /><span>历史记录</span>
            </button>
            <button type="button" aria-label="使用指南" onClick={() => setOverlay("guide")}>
              <BookOpen size={18} /><span>使用指南</span>
            </button>
            <span className="separator" />
            <button type="button" className="theme-toggle" aria-label={hydrated && dark ? "切换至浅色模式" : "切换至深色模式"}
              title={hydrated && dark ? "切换至浅色模式" : "切换至深色模式"}
              onClick={() => { saveDarkMode(!dark); setDark(!dark); }}>
              {hydrated && dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </nav>
        </div>
      </header>

      <main className="wrap">
        <div className="hero">
          <div className="hero-copy">
            <h1>API 模型能力测试
              <svg viewBox="0 0 35 38" width="35" height="38" aria-hidden="true">
                <path d="M5 18 10 3M14 23 28 12M18 31 32 30" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
              </svg>
            </h1>
            <p>一键测试中转站 API，检测模型是否存在降智现象。</p>
          </div>
          <div className="hero-art" aria-hidden="true" />
        </div>

        <div className="workspace">
          <Connection config={config} errors={errors} running={running} update={update} reset={reset}
            selectedCount={selected.length} showHelp={() => setOverlay("guide")} stop={stop}
            start={() => start(bank.questions.filter((q) => selected.includes(q.id)))} />
          <QuestionList bank={bank} selected={selected} running={running} changeBank={changeBank}
            onSelect={setSelected} preview={setOverlay} single={single} />
        </div>
        {notice && <p role="status" className="notice">{notice}</p>}
        <Results report={report} history={history} running={running} rate={rate} stop={stop} />
      </main>

      {overlay === "guide" && <Dialog title="使用指南" close={close}><Guide /></Dialog>}
      {overlay === "history" && (
        <Dialog title="历史记录" close={close}>
          <HistoryList reports={history} remove={remove}
            view={(item) => { setReport(item); close(); showResults(); }} />
        </Dialog>
      )}
      {overlay && typeof overlay === "object" && (
        <Dialog title="题目详情" close={close}>
          <QuestionPreview question={overlay} single={() => single(overlay)} running={running} />
        </Dialog>
      )}
    </div>
  );
}
