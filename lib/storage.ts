import type { Config, Report } from "./benchmark";

const historyKey = "pelican.history";
const themeKey = "pelican.dark";
const storeName = "settings";

const connectionKey = "pelican.encryptedConnection";

// Wait for the transaction to commit, not just for an individual request to succeed.
function accessKey<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pelican", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(storeName);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction(storeName, mode);
        const request = operation(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

function parseConfig(raw: string): Config {
  const value = JSON.parse(raw);
  if (typeof value?.apiKey !== "string" || typeof value.baseUrl !== "string" || typeof value.model !== "string") {
    throw new Error("Invalid connection data");
  }
  return { baseUrl: value.baseUrl, apiKey: value.apiKey, model: value.model };
}

// Old tab-only settings may be reused in memory. Do not silently copy them to disk.
export function takeSessionConnection() {
  try {
    const raw = sessionStorage.getItem("pelican.connection");
    sessionStorage.removeItem("pelican.connection");
    return raw ? parseConfig(raw) : null;
  } catch {
    return null;
  }
}

export async function readConnection() {
  const key = await accessKey<CryptoKey | undefined>("readonly", (store) => store.get("key"));
  const raw = localStorage.getItem(connectionKey);
  if (!raw || raw === "off") return { remember: raw !== "off", config: null };
  if (!key) throw new Error("Missing local key");
  const sealed = JSON.parse(raw);
  const iv = new Uint8Array(sealed.iv);
  const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, new Uint8Array(sealed.ciphertext));
  return { remember: true, config: parseConfig(new TextDecoder().decode(data)) };
}

async function encryptConnection(config: Config) {
  let key = await accessKey<CryptoKey | undefined>("readonly", (store) => store.get("key"));
  if (!key) {
    key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    await accessKey("readwrite", (store) => store.add(key, "key"));
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(config));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
  return JSON.stringify({ iv: Array.from(iv), ciphertext: Array.from(new Uint8Array(ciphertext)) });
}

// Remove ciphertext synchronously, even when the page is closed immediately after reset.
// Serialize IndexedDB operations and prevent an older save from restoring a forgotten key.
let pending = Promise.resolve();
let revision = 0;
export async function saveConnection(config: Config | null, remember: boolean) {
  const task = ++revision;
  if (!config || !remember) {
    localStorage.removeItem(connectionKey);
    if (!remember) localStorage.setItem(connectionKey, "off");
  }
  const operation = pending.then(async () => {
    if (!remember || !config) {
      await accessKey("readwrite", (store) => store.delete("key"));
    } else {
      const sealed = await encryptConnection(config);
      if (revision === task) localStorage.setItem(connectionKey, sealed);
    }
  });
  pending = operation.catch(() => {});
  return operation;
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
