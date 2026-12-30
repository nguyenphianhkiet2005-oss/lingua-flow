# iOS/iPadOS production submission preparation — December 22, 2026

Candidate only. Not an App Store Connect record, signed archive, or promise of approval. Founder target is submit a qualified binary by Dec 29, 2026 (Eastern), subject to verified core flow, rights, account and signing.

## Candidate product page (review against final binary)

- Name: LinguaFlow (availability not checked/registered; confirm each intended localization in App Store Connect before finalizing title-bearing assets).
- Subtitle (Vietnamese): Học qua phụ đề
- Description draft: Học tiếng Anh với video hoặc audio bạn được phép sử dụng. Bắt đầu bằng bài mẫu song ngữ có sẵn hoặc nhập tệp của bạn cùng phụ đề theo mốc thời gian. Chạm vào câu để xem bản dịch Việt nếu có, nghe lại từng đoạn, điều chỉnh tốc độ, lưu từ và câu để ôn tập. Dữ liệu bài học được lưu trên thiết bị, không cần đăng ký.
- Official YouTube link entry and reopen have passed simulator UI tests; live inline playback and captions have not been verified, so do not advertise them until tested and their privacy/rights reviewed. Do not advertise arbitrary YouTube/Netflix processing, AI accuracy, full vocabulary/grammar, Android or any unverified device feature. Add verified features only after evidence.
- Original AppIcon asset: 1024×1024 RGB, derived from the repository's original subtitle mark. No third-party branding.
- Screenshots: capture from the actual final app on iPhone and iPad using approved content; no mockups or fixture-only screenshots presented as a production capability.
- Support: project issue tracker exists; owner confirmation/contact required. Final privacy policy URL needs public accessible owner-reviewed document. [Privacy statement candidate](PRIVACY.md) is not final.
- Pricing, territory, age-rating questions, content rights, privacy labels and legal agreements: owner review required; no values guessed or submitted.

## Large-display screenshot capture gate

The older iPhone 17 Pro capture (1206×2622) is valid simulator evidence but not the required large-display slot. Never upscale/crop it. On a **disposable** macOS runner serially after both native functional jobs pass for the same SHA, provided portable contracts passed and the workflow was not cancelled, the supplemental large-iPhone job builds the same source and runs the existing original starter XCTest on a known large display (e.g. iPhone 17 Pro Max). The selector fails clearly if unavailable. Actual exported dimensions and opaque PNG checks must pass before renaming the unverified folder to the listing candidate folder. The workflow retains rejected diagnostics separately. Accepted-size evidence was already independently captured on 5bfda90c and 5dd87ed8. For red or cancelled feature builds, skip this extra macOS job to avoid repeated non-submittable captures; skipped listing is not a pass. Recapture on the exact green candidate. This does not replace the mandatory functional matrix or establish final signed release screenshots, owner approval or App Review readiness.

For an equivalent local disposable simulator environment after an unsigned Debug build-for-testing to `/tmp/linguaflow-ios` and exact-SHA acceptance:

```sh
xcrun simctl list devices available -j > /tmp/lf-devices.json
LF_FAMILY=iPhone LF_DISPOSABLE_SIMULATOR=1 python3 native/ios/Tests/run-simulator-checks.py --listing-only
```

Do not run on a simulator containing personal data; the real starter uses a fresh app installation. Inspect all candidate captures individually, compare with the final signed release and verify iPad listing dimensions as well. No screenshots or App Store metadata have been submitted.

## Reviewer flow candidate — original local starter

The exact ee2ac692 simulator run 51934346701 passed this local starter flow on both iPhone and iPad; real devices remain unverified. Launch a fresh app without an account; tap “Mở bài mẫu: Đặc quyền tối thiểu”. Play the bundled original 15-second educational clip, select sentence 2, inspect its authored Vietnamese line, repeat, open word selection, save a word and reopen the app. Tap Ôn tập and find the saved word; the library contains one sample. No Files permission or network call required for this path. CI now requests three named original-starter UI screenshots per family (lesson/review portrait and lesson landscape), with geometry validation and a three-day artifact only after successful starter testing. Inspect actual screenshots first; these are simulator candidate evidence, not final Store assets. Screenshots must be captured from the verified final binary. Do not claim automatic translation for this lesson, live arbitrary YouTube captions, or an airplane-mode/hardware result where only simulator tests exist.

Content provenance: original English/Vietnamese educational text and original FFmpeg-drawn cards; English generated locally with Flite kal16 (CMU/CSTR), DejaVu Sans font rendered in video, no third-party footage/music and no bundled speech engine or font file. Generation script `native/ios/Tests/generate-starter.py` and SHA/measurements in development report. Upstream references: https://github.com/festvox/flite and https://dejavu-fonts.github.io/ . Owner review of rights and public policy remains a submission gate.

## Release gates

1. Pass actual native user learning flow, source/translation quality, error handling, persistence, accessibility, supported screen sizes and real-device checks when available. Preserve desktop.
2. Review Apple guidelines 2.1, 4.2, 5.1 and 5.2; remove incomplete links/metadata and document rights to each included or streamed sample. Provide reviewer reproducible rights-cleared input and instructions, no login needed.
3. Pass unsigned Release device build and bundle inspection in CI (not a distributable IPA). Then separately verify official signing, archive/export validation and real installation when authorized.
4. Confirm active Apple Developer membership, App Store Connect access, bundle identifier, signing authority, support/privacy and rights. Do not purchase membership, accept agreements, sign or submit without required approval.
5. After submission, address review feedback and check the actual public product listing before announcing launch.

Official references reviewed Dec 22, 2026:
- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/
- https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/
- https://developer.apple.com/documentation/xcode/configuring-your-app-icon
- https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
