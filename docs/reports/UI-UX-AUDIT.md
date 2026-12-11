# UI/UX Audit

## Scope

The audit covers the shared `AppShell`/sidebar, Academy, Daily Knowledge, Personal Teacher, existing Learn workspace, and the shared light/dark token system. No browser screenshot is claimed unless captured in the current verification run.

## Changes implemented

- Added a shared Academy system overview for General English, Professional English, World Knowledge, and Daily News.
- Added visible CEFR level ranges, career tags, explicit Coming Soon curriculum tags, and a draft-content notice.
- Extended Personal Teacher with level, occupation, interests, goal, subject, and daily minutes; recommendations remain local and deterministic.
- Added an editorial Daily News queue state that refuses to display an unverified story as news.
- Added responsive system cards and status chips using existing design tokens.
- Updated the working agreement to require functional and UI/UX verification together.

## Browser evidence

Academy was exercised at 360px, 390px, 768px, 1024px, and 1440px using browser automation: `scrollWidth - clientWidth` was `0` at every size. The theme toggle was clicked and keyboard Tab focus reached an actionable course link. Daily and Teacher rendered in the production server after restart. A browser console emitted only a font preload warning; no application error was observed. A screenshot tool call was attempted but the integrated tool rejected its image output, so no screenshot file is claimed.

The target matrix still needs a final pass for every major route in both themes, reduced-motion computed-style checks, and a dedicated screen-reader audit.

## Remaining design work

Home, Discover/Explore, Profile, and a dedicated Course Details view still need a focused product-design pass. They were not rewritten in this incremental change to avoid regressions in the approved video-learning interface.
