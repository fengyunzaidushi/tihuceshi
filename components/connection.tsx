import { useState, type FormEvent } from "react";
import {
  ChevronDown, CircleHelp, Eye, EyeOff, KeyRound, Link2, Play, RotateCcw,
  ShieldCheck, SlidersHorizontal, Square,
} from "lucide-react";
import { modelNames, type Config } from "@/lib/benchmark";

function ModelMark() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path key={angle} transform={`rotate(${angle} 12 12)`} d="M8.55 14V6.91A5.45 5.45 0 0 1 19 4.72" />
      ))}
    </svg>
  );
}

export function Connection({
  config, errors, selectedCount, running, update, reset, start, stop, showHelp,
}: {
  config: Config;
  errors: Partial<Record<keyof Config, string>>;
  selectedCount: number;
  running: boolean;
  update: (field: keyof Config, value: string) => void;
  reset: () => void;
  start: () => void;
  stop: () => void;
  showHelp: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const [typingModel, setTypingModel] = useState(false);
  const custom = typingModel || !modelNames.includes(config.model);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!running && selectedCount) start();
  }

  return (
    <section className="card connection" aria-labelledby="connection-title">
      <div className="card-heading">
        <h2 id="connection-title"><SlidersHorizontal />API 配置</h2>
        <button type="button" className="text-button reset" disabled={running}
          onClick={() => { reset(); setVisible(false); setTypingModel(false); }}>
          <RotateCcw size={15} />重置
        </button>
      </div>
      <form onSubmit={submit} autoComplete="off" noValidate>
        <div className="field">
          <div className="label-line">
            <label htmlFor="baseUrl">Base URL</label>
            <button className="help" type="button" aria-label="Base URL 填写说明" title="Base URL 填写说明" onClick={showHelp}>
              <CircleHelp size={15} />
            </button>
          </div>
          <div className="input-shell">
            <Link2 size={19} />
            <input type="url" id="baseUrl" placeholder="https://api.example.com/v1"
              value={config.baseUrl} onChange={(e) => update("baseUrl", e.target.value)}
              required spellCheck={false} autoCapitalize="off" disabled={running}
              aria-invalid={!!errors.baseUrl} aria-describedby={errors.baseUrl ? "url-error" : undefined} />
          </div>
          {errors.baseUrl && <p role="alert" className="error" id="url-error">{errors.baseUrl}</p>}
        </div>
        <div className="field">
          <div className="label-line"><label htmlFor="apiKey">API Key</label></div>
          <div className="input-shell">
            <KeyRound size={17} />
            <input type={visible ? "text" : "password"} id="apiKey" placeholder="sk-..."
              required value={config.apiKey} onChange={(e) => update("apiKey", e.target.value)}
              spellCheck={false} autoComplete="off" autoCapitalize="off" disabled={running}
              aria-invalid={!!errors.apiKey} aria-describedby={errors.apiKey ? "key-error" : undefined} />
            <button className="icon-button" type="button" aria-label={visible ? "隐藏密钥" : "显示密钥"}
              aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.apiKey && <p role="alert" className="error" id="key-error">{errors.apiKey}</p>}
        </div>
        <div className="field">
          <div className="label-line"><label htmlFor="modelSelect">测试模型</label></div>
          <div className="input-shell model-select">
            <ModelMark />
            <select id="modelSelect" value={custom ? "" : config.model} disabled={running}
              onChange={(e) => { setTypingModel(!e.target.value); update("model", e.target.value); }}>
              {modelNames.map((name) => <option value={name} key={name}>{name.toUpperCase()}</option>)}
              <option value="">自定义模型 ID</option>
            </select>
            <ChevronDown size={17} />
          </div>
          {custom && (
            <div className="input-shell custom-model">
              <input type="text" id="model" aria-label="自定义模型 ID" spellCheck={false}
                placeholder="输入模型 ID" disabled={running} value={config.model}
                aria-invalid={!!errors.model} onChange={(e) => update("model", e.target.value)} />
            </div>
          )}
          {errors.model && <p role="alert" className="error">{errors.model}</p>}
        </div>
        <div className="form-bottom">
          {running ? (
            <button type="button" className="primary stop" onClick={stop}>
              <Square size={15} fill="currentColor" />停止测试
            </button>
          ) : (
            <button type="submit" className="primary" disabled={!selectedCount}>
              <Play size={17} fill="currentColor" strokeWidth={2.5} />
              {selectedCount ? <>开始测试 <span className="count">({selectedCount} 题)</span></> : "请先选择题目"}
            </button>
          )}
          <p className="privacy"><ShieldCheck size={16} />API Key 仅保存在当前浏览器中</p>
        </div>
      </form>
    </section>
  );
}
