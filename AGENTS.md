<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Authoritative execution rule

- Mọi prompt phát triển sản phẩm hoặc đặc tả Founder gửi, kể cả nội dung pasted/đính kèm, được xem là yêu cầu triển khai trực tiếp trừ khi Founder ghi rõ chỉ phân tích.
- Đọc nội dung đính kèm, kiểm tra repository, trực tiếp chỉnh sửa mã nguồn, chạy kiểm thử, sửa lỗi và tiếp tục các phần khả thi; không chỉ tóm tắt hoặc lập kế hoạch.
- Ghi tiến độ vào `docs/MASTER-DEVELOPMENT-STATUS.md` và giữ tài liệu authoritative đồng bộ với code.
- Chỉ dừng để hỏi khi cần quyền truy cập, chi phí, quyết định bảo mật/bản quyền hoặc thao tác có nguy cơ mất dữ liệu; không bypass GitHub Push Protection hay security controls.

## LinguaFlow working agreement

- Giao tiếp với Founder bằng tiếng Việt; báo cáo rõ bằng chứng kiểm thử và các giới hạn chưa xác minh.
- Chủ động phân tích, lập kế hoạch, triển khai, kiểm thử, sửa lỗi và cập nhật tài liệu; không chỉ đưa hướng dẫn.
- Giữ nguyên thiết kế đã được phê duyệt và phạm vi yêu cầu; không redesign hoặc sửa các khu vực không liên quan khi chưa cần thiết.
- Không gọi API trả phí, bật dịch vụ AI tính phí, hoặc làm phát sinh chi phí nếu chưa có chấp thuận rõ ràng.
- Bảo vệ dữ liệu người dùng, secrets và thông tin môi trường; không đọc, in hoặc commit credentials.
- Không xóa dữ liệu, dùng thao tác Git phá hủy, force-push, reset/clean/restore destructive, hoặc thay đổi production Supabase khi chưa được phép.
- Luôn giữ thay đổi hiện có của người dùng, chạy các kiểm thử phù hợp, và chỉ báo cáo tính năng hoàn thành khi đã có bằng chứng.
- Cập nhật `DEVELOPMENT-PROGRESS.md` sau milestone có ý nghĩa.
- Commit và push lên `origin/main` sau khi thay đổi liên quan đã được kiểm chứng; chỉ hỏi Founder khi cần quyết định quan trọng về sản phẩm, chi phí, quyền truy cập hoặc dữ liệu.
- Giới hạn của browser tích hợp hoặc codec bên ngoài không được chặn các phần phát triển có thể kiểm thử độc lập bằng fixture hợp lệ; phải phân biệt rõ kết quả fixture với live verification và không bịa kết quả live.
- Mọi nhiệm vụ phát triển phải kiểm tra cả Functional Quality và UI/UX Quality. Chức năng chỉ được đánh dấu VERIFIED khi luồng sử dụng, trạng thái loading/empty/error, accessibility, responsive layout, light/dark theme và reduced-motion behavior đã được kiểm tra trong phạm vi thực tế.
