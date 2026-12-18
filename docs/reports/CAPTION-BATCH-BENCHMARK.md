# Whole-transcript English → Vietnamese test — 2026-12-18

## Actual browser batch

A synthetic 10-cue SRT was imported into the production build in Chromium; OptimaMT q8 actually ran locally in the browser. [Candidate run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50285789034). This is not YouTube live translation and not a representative accuracy estimate. The two previously reviewed telescope/train repairs are applied; a pass of the numeric guard is not a semantic check.

| Source | Human reference | Displayed batch output |
|---|---|---|
| The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn sử dụng một tấm gương. |
| The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. |
| The package weighs 2.5 kilograms, not 25. | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Blocked; retained source |
| The firewall blocks unauthorized network traffic. | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. |
| Do not open the door until the train stops. | Đừng mở cửa cho đến khi tàu dừng. | Đừng mở cửa cho đến khi tàu dừng lại. |
| The pump operates at 12:05, not 12:50. | Máy bơm hoạt động lúc 12:05, không phải 12:50. | Blocked; retained source |
| The sensor does not detect smoke. | Cảm biến không phát hiện khói. | Bộ nhạy không phát ra khói. |
| The sample contains 1.5 grams of salt. | Mẫu chứa 1,5 gam muối. | Blocked; retained source |
| The router forwards packets between networks. | Bộ định tuyến chuyển tiếp các gói tin giữa các mạng. | Các tuyến đường đi tới giữa các kênh. |
| The river bank was flooded after heavy rain. | Bờ sông bị ngập sau trận mưa lớn. | Nước sông ngập tràn sau cơn mưa lớn. |

Seven of ten cues displayed an unverified suggestion, three were blocked. The telescope and train outputs match the references using existing repairs; the door negation is acceptable. Firewall, sensor, router and river-bank results are semantically wrong or materially incomplete. Learner correction of the firewall and blocked weight appeared immediately in the exact timed cue and survived reload; model output was not used as a verified translation. Merged-sentence answers are never projected onto individual cue timestamps.

## Additional actual free local model comparison

[CPU benchmark run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50286268186), script `node --experimental-strip-types scripts/benchmark-caption-batch.mjs`. Both q8 models use the existing repairs and numerical guard. Values below are **raw** inference with guard outcome; see [model/license/download details](MULTILINGUAL-TRANSLATION-BENCHMARK.md). No hosted inference or paid API.

| Source | Human reference | OptimaMT raw (guard) | M2M100 raw (guard) |
|---|---|---|---|
| The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn trong gương. (pass) | Các thiên văn học sử dụng gương. (pass) |
| The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. (pass) | Chuyến tàu rời đi lúc 7:15 chứ không phải lúc 7:50. (pass) |
| The pump operates at 12:05, not 12:50. | Máy bơm hoạt động lúc 12:05, không phải 12:50. | Máy bơm lúc 12 giờ05, không phải 12 giờ rưỡi. (blocked) | Máy bơm hoạt động lúc 12:05, không phải lúc 12:50. (pass) |
| The sensor does not detect smoke. | Cảm biến không phát hiện khói. | Bộ nhạy không phát ra khói. (pass) | Máy cảm biến không phát hiện hàm. (pass) |
| The sample contains 1.5 grams of salt. | Mẫu chứa 1,5 gam muối. | Mẫu này chứa những hộp đựng muối. (blocked) | Bảng mẫu chứa 1,5 gram muối. (pass) |
| The firewall blocks unauthorized network traffic. | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. (pass) | Firewall chặn lưu lượng truy cập mạng không được phép. (pass) |
| The package weighs 2.5 kilograms, not 25. | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Gói tin này là gói phân bón, không phải 25. (blocked) | Bộ gói nặng 2,5 kg, không phải 25. (pass) |

M2M100 preserves both pump times and meaning in the new case; retains salt amount, though “Bảng mẫu” is awkward/wrong noun; the sensor still mistranslates smoke as “hàm”. It improves the firewall result and weight facts but still has awkward terminology. Its telescope output remains wrong. No model switch or new verified pair is justified; keep the existing optional explicit larger-model comparison on individual sentences. The batch itself uses only the existing smaller model.

## User-flow evidence and limitations

104/104 Node tests, lint, Next typegen, typecheck, build, and diff check passed. Browser covered consent/decline, pause/resume (in-flight cue may finish), sequential progress, exact correction priority, local persistence and reload, no automatic model on unsupported pair, isolated language pair, invalid subtitle replacement preserving existing data, no external POST, keyboard start, 390px/dark and 1280px/light with reduced motion. Saved-translation/review regression passed. Separate live publisher-caption tests loaded 82/41/42 genuine NASA cues into the candidate and reopened from local cache; no live YouTube playback or arbitrary captions tested. Accepted model results and saved edits persist; rejected inference warnings are session state and can be encountered again after reload. Large/long video performance, all devices, and general language quality remain unverified.
