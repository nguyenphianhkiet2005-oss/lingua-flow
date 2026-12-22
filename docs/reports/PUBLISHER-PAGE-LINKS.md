# Publisher article links candidate (2026-12-21 ET)

Work branch `work/publisher-page-links`, based on main `da1b9f9`. Existing reviewed NASA article URLs resolve to their existing exact catalog IDs; a shared Bennu article requires explicit selection, never the first arbitrary match. No new provider, media fetching policy, or rights expansion. Exact reviewed HTTPS origin/path only; arbitrary URLs do not trigger a new network fetch. Existing YouTube IDs and local fallback are retained. Caption failure also offers the linked local audio flow.

Verification pending: candidate workflow `verify-publisher-page-links.yml` runs Node, lint, typecheck, build, Chromium live NASA caption/actual WebM playback, reload and cached reopen, multi-video selection and invalid URL rejection, and YouTube/playlist regression. No fixture is a live claim. Check this exact branch and CI before merging; if live publisher fails, investigate without adding paid services. Do not merge temporary workflow. Arbitrary YouTube caption/ASR and broad translation quality remain incomplete.

First candidate `35ed5dc` CI `50972188687`: 151/151 Node pass; lint flagged the existing audio poll deadline as render impurity after the new import selection. Moved the event-only deadline to monotonic helpers outside the component; rerun all checks before merge.
