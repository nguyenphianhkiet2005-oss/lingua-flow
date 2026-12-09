import assert from "node:assert/strict";
import test from "node:test";
import { LANGUAGE_PACKS, detectLanguagePackRuntime, getLanguagePack } from "../src/lib/ai/language-packs.ts";

test("registry exposes the verified English-Vietnamese pack without downloading it", () => {
  const pack = getLanguagePack("en-vi-optima-mt");
  assert.ok(pack);
  assert.equal(pack.modelId, "OptimaMT/en-vi");
  assert.equal(pack.license, "CC-BY-4.0");
  assert.equal(pack.status, "not-installed");
  assert.equal(pack.requiredDownloadMiB, 109.530159);
  assert.equal(pack.requiredFiles.some((file) => file.path.includes("encoder_model_quantized")), true);
  assert.equal(LANGUAGE_PACKS.length, 1);
});

test("runtime detection has a WASM-safe fallback", () => {
  assert.equal(detectLanguagePackRuntime(), "wasm");
});
