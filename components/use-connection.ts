import { useEffect, useRef, useState } from "react";
import { defaults, fetchModels, validate, type Config } from "@/lib/benchmark";
import { readConnection, saveConnection, takeSessionConnection } from "@/lib/storage";

export function useConnection() {
  const [config, setConfig] = useState(defaults);
  const [remember, setRemember] = useState(true);
  const [restoring, setRestoring] = useState(true);
  const [saved, setSaved] = useState<Config | null>(null);
  const [warning, setWarning] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelError, setModelError] = useState("");
  const modelRequest = useRef<AbortController | null>(null);
  const keyTarget = useRef("");
  const hasStoredKey = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let cancelled = false;
    readConnection().then((stored) => {
      if (cancelled) return;
      const previous = takeSessionConnection();
      const current = stored.config ?? (stored.remember ? previous : null);
      setConfig(current ?? defaults);
      setRemember(stored.remember);
      setSaved(stored.config);
      hasStoredKey.current = !!stored.config;
      keyTarget.current = current?.baseUrl ?? "";
    }).catch(() => {
      if (cancelled) return;
      takeSessionConnection();
      setRemember(false);
      setWarning("无法读取本机配置。可临时填写并测试，或点击「重置」清除旧配置。");
    }).finally(() => {
      if (!cancelled) setRestoring(false);
    });
    return () => {
      cancelled = true;
      modelRequest.current?.abort();
    };
  }, []);

  function cancelModels() {
    modelRequest.current?.abort();
    modelRequest.current = null;
    setLoadingModels(false);
    setModelError("");
  }

  async function loadModels() {
    if (restoring || modelRequest.current) return false;
    const request = new AbortController();
    modelRequest.current = request;
    keyTarget.current = config.baseUrl;
    setLoadingModels(true);
    setModelError("");
    const result = await fetchModels(config, request.signal);
    if (request.signal.aborted) return false;
    modelRequest.current = null;
    setLoadingModels(false);
    if (!result.models) {
      setModelError(result.error);
      return false;
    }
    setModels(result.models);
    return true;
  }

  function clearModels() {
    cancelModels();
    setModels([]);
  }

  function persist(next: Config | null, enabled: boolean) {
    const task = ++revision.current;
    hasStoredKey.current = !!next;
    setWarning("");
    if (!next) setSaved(null);
    saveConnection(next, enabled).then(() => {
      if (task === revision.current) setSaved(next);
    }).catch(() => {
      if (task !== revision.current) return;
      setWarning(next
        ? "本机保存失败，本次仍可测试。请检查浏览器的存储权限。"
        : "未能清除本机配置，请在浏览器中清除此站点的数据。");
    });
  }

  function changeRemember(enabled: boolean) {
    setRemember(enabled);
    if (enabled && !Object.keys(validate(config)).length) {
      keyTarget.current = config.baseUrl;
      persist(config, true);
    } else {
      persist(null, enabled);
    }
  }

  function rememberCurrent() {
    keyTarget.current = config.baseUrl;
    if (remember && saved !== config) persist(config, true);
  }

  function update(field: keyof Config, value: string) {
    const next = { ...config, [field]: value };
    if (field === "baseUrl" && keyTarget.current && keyTarget.current !== value) {
      next.apiKey = "";
      keyTarget.current = "";
    }
    if (field !== "model") {
      clearModels();
      if (hasStoredKey.current) persist(null, true);
    }
    setConfig(next);
  }

  function reset() {
    clearModels();
    keyTarget.current = "";
    setConfig(defaults);
    persist(null, remember);
  }

  return {
    config, update, reset, restoring, remember, changeRemember, rememberCurrent,
    models, modelError, loadingModels, loadModels, cancelModels,
    saved: saved === config, warning,
  };
}
