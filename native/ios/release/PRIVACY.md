# LinguaFlow for iPhone/iPad — privacy statement candidate

**Draft for owner review, 2026-12-22.** This describes the current local-only native source, not the web app or a future streaming/ASR service. It is not the final App Store privacy disclosure. Re-audit the shipped binary, dependencies and every supported platform before publishing or answering App Store Connect.

## Tiếng Việt

- Không cần tài khoản. Ứng dụng lưu bản sao tệp audio/video, phụ đề, câu đã lưu và vị trí học trong vùng dữ liệu riêng của ứng dụng trên thiết bị.
- Mã bản native hiện tại không gửi nội dung bài học đến máy chủ LinguaFlow, không thêm quảng cáo hoặc SDK phân tích/theo dõi. Người học chọn tệp qua hệ thống Tệp; các nhà cung cấp tệp và sao lưu hệ thống có chính sách, cài đặt riêng.
- Khi người học chủ động bấm dịch, tính năng dịch của iOS có thể yêu cầu tải gói ngôn ngữ. Bản dịch máy có thể không chính xác. Không bật dịch vụ dịch trả phí hoặc tài khoản bên ngoài.
- Nếu xóa ứng dụng bằng **Delete App**, vùng dữ liệu của ứng dụng trên thiết bị bị xóa; giữ tệp gốc trước. Offload App giữ dữ liệu. Bản sao lưu hệ thống được quản lý qua cài đặt iOS; không khẳng định xóa bản sao lưu hoặc tệp gốc.
- Hỗ trợ: [GitHub Issues của LinguaFlow](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/issues) là trang công khai. Không đăng dữ liệu bài học, tài liệu riêng tư, thông tin cá nhân hoặc bí mật ở đó. Chủ dự án cần xác nhận kênh tiếp nhận và thông tin liên hệ phù hợp trước khi phát hành.

## English

- No account is required. Copies of learner-selected audio/video, timed captions, saved sentences and position are stored in the app's sandbox on the device.
- This native source does not send lesson content to a LinguaFlow server and contains no app advertising or analytics/tracking SDK. The system Files providers and device backups are governed by the user's settings and provider policies.
- An explicit translation request can ask iOS to download system language resources. Machine translation may be inaccurate. No paid translation service or external account is configured by this app.
- Delete App removes the local app container; keep your originals first. Offload App retains data. Device backups are managed by the operating system; this does not delete originals or existing backups.
- Support: the [public project issue tracker](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/issues). Do not post private content, personal information or secrets. The owner must confirm the support channel and appropriate contact details before release.

## Release audit tasks

The current source has no first-party network collection, no advertising/analytics SDK, no account, and no explicit required-reason API invocation found in the app sources. The bundled manifest is a candidate for this exact scope, not a statement about later functionality. Verify archive's linked components, actual service behavior, backup implications, required-reason APIs and App Store Connect disclosures on all shipped targets. Streaming and new translation/ASR providers require a fresh review. Do not declare privacy responses or publish the final policy until approved.
