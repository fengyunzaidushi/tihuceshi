import { useState, type FormEvent } from "react";
import {
  ChevronDown, CircleHelp, Eye, EyeOff, KeyRound, Link2, LoaderCircle, Play, RefreshCw, RotateCcw, Search,
  ShieldCheck, SlidersHorizontal, Square,
} from "lucide-react";
import { modelNames, type Config } from "@/lib/benchmark";
import { ModelPicker } from "./model-picker";
import type { useConnection } from "./use-connection";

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
  connection, errors, selectedCount, running, update, reset, save, loadModels, start, stop, showHelp,
}: {
  connection: ReturnType<typeof useConnection>;
  save: () => void;
  loadModels: () => Promise<boolean>;
  errors: Partial<Record<keyof Config, string>>;
  selectedCount: number;
  running: boolean;
  update: (field: keyof Config, value: string) => void;
  reset: () => void;
  start: () => void;
  stop: () => void;
  showHelp: () => void;
}) {
  const { config, remember, saved, warning, restoring, changeRemember } = connection;
  const { models, loadingModels, modelError, cancelModels } = connection;
  const disabled = running || restoring;
  const [visible, setVisible] = useState(false);
  const [typingModel, setTypingModel] = useState(false);
  const [picking, setPicking] = useState(false);
  const available = models.length ? models : modelNames;
  const custom = typingModel || !available.includes(config.model);

  async function discover() {
    if (await loadModels()) {
      setTypingModel(false);
      // Don't interrupt a guide or prompt preview opened while waiting for the relay.
      if (!document.querySelector("dialog[open]")) setPicking(true);
    }
  }

  function selectModel(id: string) {
    setPicking(false);
    setTypingModel(!id);
    update("model", id);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!disabled && !loadingModels && selectedCount) start();
  }

  return (
    <section className="card connection" aria-labelledby="connection-title">
      <div className="card-heading">
        <h2 id="connection-title"><SlidersHorizontal />API 配置</h2>
        <button type="button" className="text-button reset" disabled={disabled} title="清除本机保存的接口配置和密钥"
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
            <span className="protocol-label">Responses API</span>
          </div>
          <div className="input-shell">
            <Link2 size={19} />
            <input type="url" id="baseUrl" placeholder="https://api.example.com/v1"
              value={config.baseUrl} onChange={(e) => update("baseUrl", e.target.value)}
              required spellCheck={false} autoCapitalize="off" disabled={disabled}
              aria-invalid={!!errors.baseUrl} aria-describedby={errors.baseUrl ? "url-error" : undefined} />
          </div>
          {errors.baseUrl && <p role="alert" className="error" id="url-error">{errors.baseUrl}</p>}
        </div>
        <div className="field">
          <div className="label-line">
            <label htmlFor="apiKey">API Key</label>
            <div className="remember-options">
              {remember && saved && <span role="status">已保存</span>}
              {remember && !saved && config.apiKey && !running && !loadingModels && (
                <button type="button" className="text-button" onClick={save}>立即保存</button>
              )}
              <label title="开始测试时加密保存。取消勾选可删除本机保存的密钥。">
                <input type="checkbox" checked={remember} disabled={disabled}
                  onChange={(event) => changeRemember(event.target.checked)} />
                在本机记住密钥
              </label>
            </div>
          </div>
          <div className="input-shell">
            <KeyRound size={17} />
            <input type={visible ? "text" : "password"} id="apiKey" placeholder="sk-..."
              required value={config.apiKey} onChange={(e) => update("apiKey", e.target.value)}
              spellCheck={false} autoComplete="off" autoCapitalize="off" disabled={disabled}
              aria-invalid={!!errors.apiKey} aria-describedby={errors.apiKey ? "key-error" : undefined} />
            <button className="icon-button" type="button" disabled={restoring} aria-label={visible ? "隐藏密钥" : "显示密钥"}
              aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.apiKey && <p role="alert" className="error" id="key-error">{errors.apiKey}</p>}
          {warning && <p role="alert" className="error">{warning}</p>}
        </div>
        <div className="field">
          <div className="label-line model-label">
            <label htmlFor="modelSelect">测试模型</label>
            {models.length > 0 && (
              <button type="button" className="model-count" disabled={disabled || loadingModels}
                aria-label={`搜索已获取的 ${models.length} 个模型`} onClick={() => setPicking(true)}>
                <Search size={12} />{models.length} 个
              </button>
            )}
            {loadingModels ? (
              <button type="button" className="text-button" onClick={cancelModels} aria-label="取消获取模型">
                <LoaderCircle className="spinner" size={14} />获取中 · 取消
              </button>
            ) : (
              <button type="button" className="text-button" onClick={discover} disabled={disabled}>
                <RefreshCw size={14} />{models.length ? "刷新模型" : "获取模型"}
              </button>
            )}
          </div>
          <div className="input-shell model-select">
            <ModelMark />
            <select id="modelSelect" value={custom ? "" : config.model} disabled={disabled || loadingModels}
              onChange={(e) => selectModel(e.target.value)}>
              {available.map((name) => <option value={name} key={name}>{models.length ? name : name.toUpperCase()}</option>)}
              <option value="">自定义模型 ID</option>
            </select>
            <ChevronDown size={17} />
          </div>
          {custom && (
            <div className="input-shell custom-model">
              <input type="text" id="model" aria-label="自定义模型 ID" spellCheck={false} autoFocus={typingModel}
                placeholder="输入模型 ID" disabled={disabled || loadingModels} value={config.model}
                aria-invalid={!!errors.model} onChange={(e) => update("model", e.target.value)} />
            </div>
          )}
          {errors.model && <p role="alert" className="error">{errors.model}</p>}
          {modelError && <p role="alert" className="error">{modelError}</p>}
        </div>
        <div className="form-bottom">
          {running ? (
            <button type="button" className="primary stop" onClick={stop}>
              <Square size={15} fill="currentColor" />停止测试
            </button>
          ) : (
            <button type="submit" className="primary" disabled={restoring || loadingModels || !selectedCount}>
              <Play size={17} fill="currentColor" strokeWidth={2.5} />
              {selectedCount ? <>开始测试 <span className="count">({selectedCount} 题)</span></> : "请先选择题目"}
            </button>
          )}
          <p className="privacy"><ShieldCheck size={16} />密钥仅发往指定中转站，不上传本站</p>
        </div>
      </form>
      {picking && models.length > 0 && (
        <ModelPicker models={models} current={config.model} select={selectModel} close={() => setPicking(false)} />
      )}
    </section>
  );
}
