# Held-out EN–VI evaluation in CPU and browser WASM — 2026-12-21

Base main `68de7952d52e09d378c51c499c874cc9f162e9a0`, verified candidate `ff70f6945ec3c77b89c38898963f071bb0249ba8`. First [run 50903028528](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50903028528) produced 48 CPU rows but isolated Chromium could not import the bare ONNX-runtime module. That was a harness failure, not model evidence. [Run 50903664427](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50903664427) uses a locally bundled ESM research entry; all checks succeed. The model is not configured in the product. No hosted inference, third-party user data, credentials, or model weights in repository.

## Actual authored references and outputs

4 regression + 12 new EN–VI sentences (clock a.m./p.m., negation, units, terminology, general context). All 48 baseline + 48 post-change CPU rows and 16 post-change browser WASM rows with exact raw/selected outputs, references, warnings, and times are in [the JSONL data](ENVIT5-HELDOUT-RESULTS.jsonl). Manual grade of selected output: S = correct structured rule (not model credit), C = sufficiently complete meaning, P = partial/awkward or changed nuance (not strict pass), W = misleading/wrong, B = blocked/source-only, not pass. This is a narrow authored audit by this development pass, not independent blinded evaluation.

| Stage / model | S | C | P | W | B | Strict S+C |
|---|---:|---:|---:|---:|---:|---:|
| Before CPU OptimaMT | 2 | 1 | 1 | 4 | 8 | 3/16 |
| Before CPU M2M100 | 2 | 6 | 3 | 3 | 2 | 8/16 |
| Before CPU EnViT5 | 2 | 9 | 2 | 1 | 2 | 11/16 |
| After CPU OptimaMT | 2 | 1 | 1 | 2 | 10 | 3/16 |
| After CPU M2M100 | 2 | 6 | 3 | 2 | 3 | 8/16 |
| After CPU EnViT5 | 2 | 10 | 2 | 1 | 1 | 12/16 |
| After browser WASM EnViT5 | 2 | 12 | 0 | 1 | 1 | 14/16 |

Browser output differs from CPU (e.g. firewall deny and technician singular improved), so report separately. EnViT5 browser returns "Đĩa sao lưu vẫn không liên lạc được trong khi cập nhật." for a physically disconnected backup disk (wrong); percentage points collapse to percent (blocked). It is a promising candidate only. The two primary-model errors now blocked were firewall deny and resistor; one M2M100 wrong electrical answer now blocked. These prevent incorrect displayed meanings, not add automatic correct coverage. On the clinic case primary retains the times after repair but omits "opens", so it remains blocked; do not count that as success.

## Browser resources

Fresh isolated Chromium context, Linux runner with 390px viewport, WASM one thread, q8, actual download and inference, no paid provider, no external POST. Model progress callbacks measured 320,120,110 bytes (~305.3 MiB) across six files; browser origin storage estimate 320,123,704 bytes; initialization 4.684 s on this runner; individual inference 436–914 ms, median 608 ms. JS heap snapshot 37,300,000 bytes is **not** peak memory and excludes native/WASM allocations. Not a physical mobile or low-RAM device test nor a guarantee of download speed. Exact measurement:
```json
{
  "initMs": 4683.799999999988,
  "files": [
    [
      "config.json",
      {
        "loaded": 770,
        "total": 770
      }
    ],
    [
      "onnx/encoder_model_quantized.onnx",
      {
        "loaded": 124264939,
        "total": 124264939
      }
    ],
    [
      "generation_config.json",
      {
        "loaded": 142,
        "total": 142
      }
    ],
    [
      "tokenizer_config.json",
      {
        "loaded": 1284,
        "total": 1284
      }
    ],
    [
      "onnx/decoder_model_merged_quantized.onnx",
      {
        "loaded": 192354433,
        "total": 192354433
      }
    ],
    [
      "tokenizer.json",
      {
        "loaded": 3498542,
        "total": 3498542
      }
    ]
  ],
  "storageUsage": 320123704,
  "jsHeap": 37300000,
  "externalPosts": 0,
  "warning": "JS heap excludes WASM/native; storage estimate is browser-wide for this origin, not peak memory."
}
```

Upstream [VietAI model tree](https://huggingface.co/VietAI/envit5-translation/tree/main) labels OpenRAIL; [converted model card](https://huggingface.co/huuquyet/envit5-translation) labels WTFPL but explicitly derives from VietAI. [Conversion commit 65be527](https://huggingface.co/huuquyet/envit5-translation/commit/65be5275a7a47cfe74d16223e24c3b6aec7d6882) and [ONNX files](https://huggingface.co/huuquyet/envit5-translation/tree/main/onnx) identify origin and file sizes; the benchmark uses upstream current model IDs, not pinned revisions. Neither card/tree establishes permission to replace the upstream terms with WTFPL; exact applicable use terms remain unresolved. Do not enable or redistribute in LinguaFlow without rights review, revision pinning and device evidence. This is a technical research finding, not a legal determination.

## Evidence-driven product behavior

- Shared clock parser accepts harmless spaces after colon. This unblocks a complete candidate output while still rejecting wrong minute or explicit day-part.
- Only when source has explicit am/pm, target has a matching clock and a Vietnamese time preposition, same number of clocks and no explicit conflicting day-part, restore the omitted source period, then require all fact checks. Do not change contradictory periods, unrelated ratios, different digits, or target explicit English period. No new sentence lookup. Existing alternate path can recover previously blocked “Bơm dừng lại lúc 11:40.” → “Bơm dừng lại lúc 23:40.” from explicit source p.m.
- Opening/closing, firewall allow/deny and resistor/capacitor lexical checks prevent measured omissions; not general semantic verification.

## Actual learner flow and regressions

New eSpeak WAV + authored SRT (not ASR or YouTube). On mobile dark/reduced motion: 0/2 primary displayed; previous pump case recovers through existing explicitly accepted M2M100 with correct 23:40; fresh clinic case both model drafts rejected, learner manually enters reference (not model success); bounded actual playback and reload retain answers, no external POST; desktop light horizontal overflow check. Previous model recovery clip regression passed. 136 Node tests, lint, typegen/typecheck, build and diff check passed; standalone actual browser candidate research plus two Chromium app flows pass.

```text
2026-12-21T21:33:09.7450251Z AUDIT_CLIP_BLOCK {"source":"The pump stopped at 11:40 p.m.","reference":"Bơm dừng lại lúc 23:40.","shown":null,"warning":"0.0s\nThe pump stopped at 11:40 p.m.\nBản dịch tự động đổi giờ trong câu. Hãy xem câu gốc phía trên."}
2026-12-21T21:33:09.7478465Z AUDIT_CLIP_BLOCK {"source":"The clinic opens at 8:35 a.m. and closes at 6:20 p.m.","reference":"Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20.","shown":null,"warning":"3.5s\nThe clinic opens at 8:35 a.m. and closes at 6:20 p.m.\nChưa nhận ra nghĩa “opening / closing” (mở cửa / đóng cửa) trong bản dịch tự động. Hãy xem câu gốc, đối chiếu hoặc tự chỉnh trong Học câu."}
2026-12-21T21:33:16.9022565Z AUDIT_CLIP_ALTERNATE {"source":"The pump stopped at 11:40 p.m.","reference":"Bơm dừng lại lúc 23:40.","actual":"Bơm dừng lại lúc 23:40."}
2026-12-21T21:33:30.5562959Z AUDIT_CLIP_MANUAL {"source":"The clinic opens at 8:35 a.m. and closes at 6:20 p.m.","reference":"Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20.","actual":"Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20.","modelShown":null}
```

Reproduce CPU with `node --experimental-strip-types scripts/benchmark-envit5-heldout.mjs`. For browser research install Playwright and esbuild without modifying package/lock, install Chromium, run `node --experimental-strip-types scripts/benchmark-envit5-browser.mjs`; browser downloads artifacts, only authored cases. Actual app flow uses `tests/browser-clock-period-recovery.mjs` against built app, eSpeak installed.

Next: prioritize verified link-first coverage and additional broad language semantics rather than deploying this restricted-license candidate. Low-resource physical device, rights, arbitrary YouTube/playlist, automatic general translation still incomplete.
