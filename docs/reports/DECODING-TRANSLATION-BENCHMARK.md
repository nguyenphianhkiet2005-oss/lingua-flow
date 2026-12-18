# OptimaMT decoding comparison — 2026-12-18

Measured on GitHub Actions CPU with the existing local OptimaMT q8 pack, not a hosted translation API. Script: `node --experimental-strip-types scripts/benchmark-decoding-translation.mjs`. The experimental decoder changes beam width to 4, repetition penalty to 1.2, no-repeat n-gram size to 3 and max new tokens to 128. Both candidates pass through the existing English–Vietnamese repairs and numeric guard; the table records **raw** inference plus guard outcome (not a semantic score).

| English input | Vietnamese reference | Default raw | Constrained raw | Numeric fact guard default / constrained |
| --- | --- | --- | --- | --- |
| The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn trong gương. | Kính thiên văn trong gương. | Pass / Pass |
| The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. | Pass / Pass |
| Do not open the door until the train stops. | Đừng mở cửa cho đến khi tàu dừng. | Đừng mở cửa cho đến khi tàu dừng lại. | Đừng mở cửa cho đến khi tàu dừng lại. | Pass / Pass |
| The package weighs 2.5 kilograms, not 25. | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Gói tin này là gói phân bón, không phải 25. | Gói tin này là gói phân bón, không phải 25. | Blocked / Blocked |
| The firewall blocks unauthorized network traffic. | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. | Các rào chắn đường giao thông. | Pass / Pass |
| The temperature fell to minus 2.5 degrees Celsius. | Nhiệt độ giảm xuống âm 2,5 độ C. | Nhiệt độ đã đạt đến độ C độ C. | Nhiệt độ đã đạt đến độ C. | Blocked / Blocked |
| The firewall rejects packets from unknown sources. | Tường lửa từ chối các gói tin từ nguồn không xác định. | Các tường thành từ nguồn chưa được biết đến. | Các tường thành từ nguồn chưa được biết đến. | Pass / Pass |
| The router forwards packets between networks. | Bộ định tuyến chuyển tiếp các gói tin giữa các mạng. | Các tuyến đường đi tới giữa các kênh. | Các tuyến đường đi tới giữa các kênh. | Pass / Pass |
| The telescope | Kính thiên văn | Kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính kính … (truncated) | Kính kính kính kính | Pass / Pass |
| The package weighs | Kiện hàng nặng | Không thể tin chính gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói gói miễn miễn miễn miễn miễn miễ… (truncated) | Không thể tin chính gói gói góid miễn miễn miễn gói gói không sao lại miễn miễnl gói gói miễn miễnd gói gói vậy gói gói ấy | Pass / Pass |

Both decoding modes produced the exact same displayed telescope and train corrections and acceptable negation. These are three acceptable outputs of eight complete-sentence samples, not a general success rate. Both modes failed the two numeric samples (correctly blocked); three cybersecurity samples passed the numeric check but were semantically wrong. The two incomplete fragments remain wrong in both modes; constrained decoding substantially shortened looping and removed duplicate “độ C”, but did not recover the intended meaning. Long looping output in the table is abbreviated; the workflow emits full raw outputs.

Decision: do not switch production decoding based on this evidence; no meaningful semantic gain. Prioritize a stronger local model or domain-sensitive inference and independent evaluation, not a claim of verified English–Vietnamese translation. The learner can now save a real suggestion with an unverified origin label, or correct it and retain the corrected answer for review. No additional language pair was verified. No paid API or new paid service used.
