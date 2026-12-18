# Contextual translation benchmark (2026-12-18)

[Actual CPU inference and Chromium verification](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50328391977) on candidate `165887bcc7237a636d1508b9301ee986b08374fd`. No hosted inference or paid service. Original authored English sentences and Vietnamese references, not a representative corpus. OptimaMT/en-vi q8 uses the selected cue alone; Qwen2.5-0.5B-Instruct q4 uses the explicit adjacent sentence in its prompt (greedy, max 100 tokens). The assistant response is extracted from the returned chat array before assessing facts. The contextual rule uses the adjacent sentence without model inference. Baseline postprocessing is the existing known-translation correction only, not the entire application caption pipeline (existing structured rules also cover some regressions).

| Source | Adjacent context | Reference | OptimaMT actual raw → known correction if changed | Qwen actual | Context rule |
|---|---|---|---|---|---|
| The telescope uses a mirror. | — | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn trong gương. → Kính thiên văn sử dụng một tấm gương. | Đây sử dụng kính hiển thị. | — |
| The train leaves at 7:15, not 7:50. | — | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. → Tàu khởi hành lúc 7:15, không phải 7:50. | Xe buýt đi vào lúc 7:15, không 7:50. | — |
| The server does not accept connections from outside the network. | — | Máy chủ không chấp nhận kết nối từ bên ngoài mạng. | Máy chủ không chấp nhận kết nối từ bên ngoài mạng. | Người dùng không chấp nhận kết nối từ xa ngoài mạng. | — |
| The package weighs 2.5 kilograms, not 25. | — | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Gói tin này là gói phân bón, không phải 25. | Một bao gói nặng 2.5 kg, không phải 25 kg. | — |
| The firewall blocks unauthorized network traffic. | — | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. | Ngăn chặn các thông tin không chính xác từ mạng. | — |
| The current is too high. | An electrical circuit is connected to a battery. | Dòng điện quá lớn. | Nước chảy lên cao quá. | Công suất điện trở quá cao. | Dòng điện quá lớn. |
| The bank was flooded. | Heavy rain caused the river to overflow. | Bờ sông bị ngập. | Ngân hàng đã bị đóng băng. | Công suất mưa lớn khiến sông đổ ra nước. | Bờ sông bị ngập. |
| The bank was closed. | The customer wanted to deposit money. | Ngân hàng đã đóng cửa. | Ngân hàng đã đóng cửa. | Bao cua xin muốn chuyển tiền. | Ngân hàng đã đóng cửa. |
| Close the port. | The network administrator found an unused TCP service. | Hãy đóng cổng. | Đóng cổng lại. | Đóng lại port. | Hãy đóng cổng. |
| The charge is negative. | We are discussing the electron in physics. | Điện tích là âm. | - Không. | Thay nhìu, năng lượng là âm ỉ. | Điện tích là âm. |
| The port is open. | The ship entered the harbor. | Cảng đang mở cửa. | Cổng mở. | Về bờ, cửa hàng được mở. | Cảng đang mở cửa. |
| The current is low. | The voltage across the resistor changed. | Dòng điện thấp. | Dòng chảy đã cạn. | Thời lượng điện áp qua bộ phận tiêu cực giảm. | Dòng điện thấp. |
| The charge is positive. | The proton is a subatomic particle. | Điện tích là dương. | Giá là dương. | Điều kiện là một粒子. | Điện tích là dương. |
| The server is not available until 08:05. | — | Máy chủ chưa khả dụng cho đến 08:05. | Máy phục vụ không sẵn sàng cho tới « %s »: %s | Người dùng được đợi đến 08:00. | — |
| The motor consumes 3.5 watts, not 35. | — | Động cơ tiêu thụ 3,5 watt, không phải 35 watt. | Không phải 35. | Xe máy tiêu thụ 3.5瓦, không 35瓦. | — |

## Interpretation

- All eight intentionally supported context-rule examples match the authored reference. Six repair a semantic failure by OptimaMT (current high/low, flooded river bank, open harbor port, positive/negative electric charge); two already have acceptable meanings from OptimaMT (closed financial bank and network port). This is controlled evidence, **not** a general translation accuracy metric. Ambiguous, non-adjacent, unsupported syntax and language pairs abstain.
- Qwen is rejected: it substitutes microscope for telescope, bus for train, user for server, confuses river/electric senses despite context, and changes 08:05 to 08:00. It does improve the weight sample relative to raw OptimaMT, but that does not justify replacement. No model added to application.
- Fact guard alone is not semantic verification: OptimaMT accepts wrong firewall/current/bank outputs; three baseline outputs fail the quantitative guard (package, server time, motor). Qwen fails guard for server time and motor. The current structured/known rules remain available for covered input; an unknown cue may still require learner correction.
- 111/111 Node tests, lint, typecheck, Next typegen, build and diff check passed. Chromium: timed original SRT fixture with identical "The port is closed." at two distinct positions under network and harbor context, immediate translations, independent saved answers, reload and distant-context abstention, keyboard, mobile dark/desktop light, reduced motion, no model transfer. Vocabulary resolution verified by unit test. Existing structured fixture and actual OptimaMT inference plus saved-translation/context/manual-correction/review regression passed. Not a live YouTube test or evidence of universal multilingual support.
