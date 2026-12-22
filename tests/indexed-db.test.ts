import assert from "node:assert/strict";
import test from "node:test";
import { putStoreRecord } from "../src/lib/storage/indexedDb.ts";

test("failed media put aborts before retry and preserves the request error", async () => {
  const injected = new DOMException("synthetic failure", "QuotaExceededError");
  let attempts = 0, aborts = 0, closes = 0;
  let abortObserved = false;
  const database = {
    close() { closes++; },
    transaction() {
      const tx = {
        error: null,
        oncomplete: () => {},
        onabort: () => {},
        objectStore() {
          return { put() {
            attempts++;
            if (attempts === 1) throw injected;
            const request = {};
            queueMicrotask(() => tx.oncomplete());
            return request;
          } };
        },
        abort() {
          aborts++;
          queueMicrotask(() => { abortObserved = true; tx.onabort(); });
        },
      };
      return tx;
    },
  };
  const indexedDB = { open() {
    const request = { result: database, onsuccess: () => {} };
    queueMicrotask(() => request.onsuccess());
    return request;
  } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { value: { indexedDB }, configurable: true });
  try {
    await assert.rejects(putStoreRecord("media_assets", { id: "fixture" }), error => error === injected);
    assert.equal(aborts, 1);
    assert.equal(abortObserved, true);
    assert.equal(closes, 1);
    await putStoreRecord("media_assets", { id: "fixture" });
    assert.equal(attempts, 2);
    assert.equal(closes, 2);
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
