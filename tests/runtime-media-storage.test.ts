import assert from "node:assert/strict";
import test from "node:test";
import { encodeRuntimeMediaBytes, restoreRuntimeMediaBlob, RUNTIME_MEDIA_BYTES_LIMIT } from "../src/app/lib/runtimeMediaStorage.ts";

test("bounded media bytes round trip via structured clone, retaining MIME and legacy Blob", async () => {
  const old = new Blob([Uint8Array.of(1,2,3,4)], { type: "audio/wav" });
  assert.equal(restoreRuntimeMediaBlob({ blob: old }), old);
  const stored = structuredClone(await encodeRuntimeMediaBytes(old));
  const restored = restoreRuntimeMediaBlob(stored);
  assert.equal(restored?.type, "audio/wav");
  assert.deepEqual(new Uint8Array(await restored!.arrayBuffer()), Uint8Array.of(1,2,3,4));
  assert.equal(restoreRuntimeMediaBlob({}), undefined);
});

test("large media does not use byte fallback", async () => {
  const large = new Blob([new Uint8Array(RUNTIME_MEDIA_BYTES_LIMIT + 1)]);
  await assert.rejects(encodeRuntimeMediaBytes(large), /bounded/);
});
