import { defaults, type Config, type Report } from "./benchmark";

const sessionKey = "pelican.connection";
const historyKey = "pelican.history";
const themeKey = "pelican.dark";

export function readConnection(): Config {
  if (typeof window === "undefined") return defaults;
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
    if (value && typeof value.apiKey === "string" && typeof value.baseUrl === "string" && typeof value.model === "string") {
      return value;
    }
  } catch { /* Storage can be unavailable in a private browsing session. */ }
  return defaults;
}

export function saveConnection(config?: Config) {
  try {
    if (config) sessionStorage.setItem(sessionKey, JSON.stringify(config));
    else sessionStorage.removeItem(sessionKey);
    return true;
  } catch {
    return false;
  }
}

export function readDarkMode() {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(themeKey) === "true";
  } catch {
    return false;
  }
}

export function saveDarkMode(dark: boolean) {
  try {
    localStorage.setItem(themeKey, String(dark));
  } catch { /* The toggle still works in memory. */ }
}

export function readHistory(): Report[] {
  try {
    const list = JSON.parse(localStorage.getItem(historyKey) || "[]");
    if (Array.isArray(list)) return list.filter((item) =>
      typeof item?.id === "string" && Array.isArray(item.results) && item.results.length > 0,
    );
  } catch { /* A storage error should not prevent running a new test. */ }
  return [];
}

export function saveHistory(reports: Report[]) {
  try {
    localStorage.setItem(historyKey, JSON.stringify(reports.slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}

export function saveReport(report: Report) {
  const reports = readHistory();
  const index = reports.findIndex(({ id }) => report.id === id);
  if (index === -1) reports.unshift(report);
  else reports[index] = report;
  return saveHistory(reports);
}
