# Translation fact audit — candidate (2026-12-21)

Base 73bf17511faaa2bbefaf7f4778b1df09073019e6. CPU benchmark run 50845320980 (job 156927919971) passed 125 Node tests, lint, typecheck and build. Actual q8 OptimaMT and M2M100 outputs (no paid API; references prepared before running; guard acceptance is not a semantic score).

| Model | Source | Reference | Actual raw | Previous displayed output |
| --- | --- | --- | --- | --- |
| OptimaMT/en-vi | The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn trong gương. | Kính thiên văn sử dụng một tấm gương. |
| OptimaMT/en-vi | The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. | Tàu khởi hành lúc 7:15, không phải 7:50. |
| OptimaMT/en-vi | The router did not forward the packet. | Bộ định tuyến đã không chuyển tiếp gói tin. | Bộ chỉ đường không chuyển hướng. | Bộ chỉ đường không chuyển hướng. |
| OptimaMT/en-vi | The server never sends private keys. | Máy chủ không bao giờ gửi khóa riêng. | Máy chủ không bao giờ cung cấp bí mật. | Máy chủ không bao giờ cung cấp bí mật. |
| OptimaMT/en-vi | The seminar begins at 16:20, not 16:55. | Hội thảo bắt đầu lúc 16:20, không phải 16:55. | Cuộc hội thảo bắt đầu vào lúc 16:20, chứ không phải là 16 giờ 15. | Cuộc hội thảo bắt đầu vào lúc 16:20, không phải 16:55. |
| OptimaMT/en-vi | The motor draws 8 amperes, not 18 amperes. | Động cơ tiêu thụ dòng điện 8 ampe, không phải 18 ampe. | Động cơ kéo 8 con sóng, không phải 18 con. | Động cơ kéo 8 con sóng, không phải 18 con. |
| OptimaMT/en-vi | The tank holds 24 liters of water. | Bồn chứa 24 lít nước. | Cái bể chứa 24 lít nước. | Cái bể chứa 24 lít nước. |
| OptimaMT/en-vi | The password expires after 90 days. | Mật khẩu hết hạn sau 90 ngày. | Mật khẩu chỉ sau 90 ngày. | Mật khẩu chỉ sau 90 ngày. |
| OptimaMT/en-vi | The technician replaced the faulty circuit breaker. | Kỹ thuật viên đã thay cầu dao bị hỏng. | Cái máy thay thế bộ phận. | Cái máy thay thế bộ phận. |
| OptimaMT/en-vi | The switch is not connected to the router. | Bộ chuyển mạch không được kết nối với bộ định tuyến. | Công tắc không kết nối đến bộ định vị. | Công tắc không kết nối đến bộ định vị. |
| OptimaMT/en-vi | Do not disconnect the device before the update finishes. | Đừng ngắt kết nối thiết bị trước khi bản cập nhật hoàn tất. | Không bỏ chọn thiết bị trước khi cập nhật. | Không bỏ chọn thiết bị trước khi cập nhật. |
| OptimaMT/en-vi | The sample weighs 4.2 milligrams, not 42 milligrams. | Mẫu nặng 4,2 miligam, không phải 42 miligam. | Mẫu kích thước 4.2 mg, không phải 42 m. | Mẫu kích thước 4.2 mg, không phải 42 m. |
| OptimaMT/en-vi | The pump stopped at 11:40 p.m. | Máy bơm dừng lúc 23:40. | Máy bơm đã dừng lúc 11:40 chiều. | Máy bơm đã dừng lúc 11:40 chiều. |
| Xenova/m2m100_418M | The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Các thiên văn học sử dụng gương. | Kính thiên văn sử dụng một tấm gương. |
| Xenova/m2m100_418M | The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Chuyến tàu rời đi lúc 7:15 chứ không phải lúc 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. |
| Xenova/m2m100_418M | The router did not forward the packet. | Bộ định tuyến đã không chuyển tiếp gói tin. | Router không đưa gói. | Router không đưa gói. |
| Xenova/m2m100_418M | The server never sends private keys. | Máy chủ không bao giờ gửi khóa riêng. | Máy chủ không bao giờ gửi khóa riêng. | Máy chủ không bao giờ gửi khóa riêng. |
| Xenova/m2m100_418M | The seminar begins at 16:20, not 16:55. | Hội thảo bắt đầu lúc 16:20, không phải 16:55. | Hội thảo bắt đầu lúc 16:20, không phải lúc 16:55. | Hội thảo bắt đầu lúc 16:20, không phải lúc 16:55. |
| Xenova/m2m100_418M | The motor draws 8 amperes, not 18 amperes. | Động cơ tiêu thụ dòng điện 8 ampe, không phải 18 ampe. | Động cơ kéo 8 amper, không phải 18 amper. | Động cơ kéo 8 amper, không phải 18 amper. |
| Xenova/m2m100_418M | The tank holds 24 liters of water. | Bồn chứa 24 lít nước. | Hộp chứa 24 lít nước. | Hộp chứa 24 lít nước. |
| Xenova/m2m100_418M | The password expires after 90 days. | Mật khẩu hết hạn sau 90 ngày. | Mã số sẽ hết hạn sau 90 ngày. | Mã số sẽ hết hạn sau 90 ngày. |
| Xenova/m2m100_418M | The technician replaced the faulty circuit breaker. | Kỹ thuật viên đã thay cầu dao bị hỏng. | Kỹ thuật viên thay thế máy phá vỡ đường dây sai. | Kỹ thuật viên thay thế máy phá vỡ đường dây sai. |
| Xenova/m2m100_418M | The switch is not connected to the router. | Bộ chuyển mạch không được kết nối với bộ định tuyến. | Chuyển đổi không được kết nối với router. | Chuyển đổi không được kết nối với router. |
| Xenova/m2m100_418M | Do not disconnect the device before the update finishes. | Đừng ngắt kết nối thiết bị trước khi bản cập nhật hoàn tất. | Đừng tắt thiết bị trước khi update kết thúc. | Đừng tắt thiết bị trước khi update kết thúc. |
| Xenova/m2m100_418M | The sample weighs 4.2 milligrams, not 42 milligrams. | Mẫu nặng 4,2 miligam, không phải 42 miligam. | Nhóm này có trọng lượng 4,2 milligrams, không phải 42 milligrams. | Nhóm này có trọng lượng 4,2 milligrams, không phải 42 milligrams. |
| Xenova/m2m100_418M | The pump stopped at 11:40 p.m. | Máy bơm dừng lúc 23:40. | Bơm dừng lại lúc 11:40. | Original only |

All 11 new primary outputs previously passed automated checks; only the seminar and tank are meaning-equivalent, others are wrong or incomplete. M2M100 private-key result is exact; motor retains unit/contrast but is awkward, milligram subject is wrong. This is not a general quality win. Regression telescope/train remain correct via existing structured rules. Candidate guards now reject lost amperes/milligrams (value, unit, rejected alternative), missing private-key/circuit-breaker terminology, and impossible 11:40 chiều. They do not certify semantic correctness; router, password expiry, disconnect, switch, sample subject and tank alternate still need work. No sentence-specific correction was added. Re-run benchmark to check actual output and coverage, plus new Chromium learner clip (original eSpeak speech, authored timestamps, actual models, no ASR). Candidate test status pending; do not merge until all checks pass. Next run resume this branch and inspect actual Chromium outputs, then merge verified changes only; no backup work repeat. Vercel not requested for candidate.

Candidate 62e02dc run [50846146770](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50846146770) passed actual CPU re-run, Node (128), lint, typecheck, build, diff. Replay of raw outputs rejects five newly observed primary failures; alternate private-key and motor unit checks pass; alternate circuit breaker now blocked. First Chromium attempt stopped at incorrect test locator (both cues pending, button is "Dịch toàn bộ", not "Dịch các đoạn còn lại"). Corrected selector; no learner-flow pass claimed yet. Resume the new CI before merging.
