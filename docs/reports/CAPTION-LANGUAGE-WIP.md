# Caption-language choice — candidate

Base 04bb2ae9. Explicit choice for mismatched caption language, exact source/target cache selection, unsupported or missing provider language rejected with existing file/transcript/audio recovery. No changes to provider or model. Candidate CI pending: run Node/lint/typecheck/build and live NASA caption + synthetic unknown-language and French SRT, playlist and fallback regressions. Resume work/caption-language-choice; do not merge until evidence is checked. No arbitrary YouTube or translation accuracy claim.

CI 50880357714 passed Node/lint/typecheck/build, failed exact French cached reopen after switching pair rapidly (English reopened). Guard async settings hydration against edits and extend existing pending mirror mechanism to settings before rerunning. Keep candidate unmerged until Chromium passes.
