import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { readConnection, saveConnection, takeSessionConnection } from "../lib/storage.ts";

const config = { baseUrl: "https://relay.example/v1", apiKey: "example-offline-key", model: "custom-model" };

const storageKey = "pelican.encryptedConnection";
beforeEach(() => {
  globalThis.localStorage = new Map();
  localStorage.getItem = localStorage.get;
  localStorage.setItem = localStorage.set;
  localStorage.removeItem = localStorage.delete;
  globalThis.indexedDB = new IDBFactory();
});

async function storedRecord() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("pelican");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction("settings").objectStore("settings").get("key");
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
      db.close();
    };
  });
}

test("remembers a single encrypted connection independently of tab storage", async () => {
  assert.deepEqual(await readConnection(), { remember: true, config: null });
  await saveConnection(config, true);
  const record = JSON.parse(localStorage.getItem(storageKey));
  const key = await storedRecord();
  assert.deepEqual(Object.keys(record).sort(), ["ciphertext", "iv"]);
  assert.equal(key.extractable, false);
  assert.equal(key.algorithm.name, "AES-GCM");
  assert.ok(record.ciphertext.length > 0);
  assert.equal(new TextDecoder().decode(new Uint8Array(record.ciphertext)).includes(config.apiKey), false);
  assert.deepEqual(await readConnection(), { remember: true, config });
  const changed = { ...config, model: "new-model" };
  await saveConnection(changed, true);
  assert.deepEqual((await readConnection()).config, changed);
});

test("opt-out replaces the entire saved connection with only the preference", async () => {
  await saveConnection(config, true);
  await saveConnection(null, false);
  assert.equal(localStorage.getItem(storageKey), "off");
  assert.equal(await storedRecord(), undefined);
  assert.deepEqual(await readConnection(), { remember: false, config: null });
  await saveConnection(config, false);
  assert.equal(localStorage.getItem(storageKey), "off");
  assert.equal(await storedRecord(), undefined);
});

test("reset after an in-flight save wins and deletes the local record", async () => {
  await saveConnection(config, true);
  const saving = saveConnection(config, true);
  const reset = saveConnection(null, true);
  assert.equal(localStorage.has(storageKey), false);
  await Promise.all([saving, reset]);
  assert.equal(localStorage.has(storageKey), false);
  assert.equal(await storedRecord(), undefined);
  assert.deepEqual(await readConnection(), { remember: true, config: null });
});

test("storage failure rejects and does not block a future save", async () => {
  const working = globalThis.indexedDB;
  globalThis.indexedDB = undefined;
  await assert.rejects(saveConnection(config, true));
  await assert.rejects(readConnection());
  globalThis.indexedDB = working;
  await saveConnection(config, true);
  assert.deepEqual((await readConnection()).config, config);
});

test("legacy plaintext is removed from this tab without automatically persisting it", async () => {
  globalThis.sessionStorage = new Map([["pelican.connection", JSON.stringify(config)]]);
  sessionStorage.getItem = sessionStorage.get;
  sessionStorage.removeItem = sessionStorage.delete;
  try {
    assert.deepEqual(takeSessionConnection(), config);
    assert.equal(takeSessionConnection(), null);
    assert.equal((await readConnection()).config, null);
  } finally {
    delete globalThis.sessionStorage;
  }
});
