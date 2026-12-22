# iOS/iPadOS production submission preparation — December 22, 2026

Candidate only. Not an App Store Connect record, signed archive, or promise of approval. Founder target is submit a qualified binary by Dec 29, 2026 (Eastern), subject to verified core flow, rights, account and signing.

## Candidate product page (review against final binary)

- Name: LinguaFlow (availability not checked/registered).
- Subtitle (Vietnamese): Học qua phụ đề
- Description draft: Học tiếng Anh từ video hoặc audio bạn được phép sử dụng. Nhập phụ đề theo mốc thời gian, chạm vào câu để đọc nghĩa nếu có phụ đề Việt, nghe lại đoạn, điều chỉnh tốc độ và ôn những câu đã lưu. Dữ liệu bài học được lưu trên thiết bị, không cần đăng ký.
- Optional official YouTube embedded-player candidate is not verified on a simulator yet; do not include it in the listing until tested and its privacy/rights reviewed. Do not advertise arbitrary YouTube/Netflix processing, AI accuracy, full vocabulary/grammar, Android or any unverified device feature. Add verified features only after evidence.
- Original AppIcon asset: 1024×1024 RGB, derived from the repository's original subtitle mark. No third-party branding.
- Screenshots: capture from the actual final app on iPhone and iPad using approved content; no mockups or fixture-only screenshots presented as a production capability.
- Support: project issue tracker exists; owner confirmation/contact required. Final privacy policy URL needs public accessible owner-reviewed document. [Privacy statement candidate](PRIVACY.md) is not final.
- Pricing, territory, age-rating questions, content rights, privacy labels and legal agreements: owner review required; no values guessed or submitted.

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
