# Structured English → Vietnamese translation — 2026-12-18

[Actual candidate verification and CPU benchmark](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50295617173). The closed, original grammar composes known technical subjects, verb forms and objects (including explicit negation), limited time contrasts and mass statements. It consumes a full declarative sentence, abstains on unknown words/modifiers, questions, fragments, unsupported tenses and other language pairs. It does not use a model, network or paid service. The existing numerical guard is applied to its output before displaying it.

## Actual comparison with OptimaMT q8

The script `node --experimental-strip-types scripts/benchmark-structured-translation.mjs` ran real OptimaMT CPU inference. References are original, hand-authored controlled samples designed to exercise supported combinations, not an independent corpus or general accuracy estimate. The model column shows the existing repaired output (including the two prior telescope/train corrections) and whether it passes the fact guard. Exact raw output remains in the linked job log.

| Group | Source | Human reference | Actual OptimaMT after repairs (guard) | Actual structured output |
|---|---|---|---|---|
| regression | The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn sử dụng một tấm gương. (pass) | Kính thiên văn sử dụng một tấm gương. |
| regression | The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. (pass) | Tàu khởi hành lúc 7:15, không phải 7:50. |
| regression | The firewall blocks unauthorized network traffic. | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. (pass) | Tường lửa chặn lưu lượng mạng trái phép. |
| regression | The sensor does not detect smoke. | Cảm biến không phát hiện khói. | Bộ nhạy không phát ra khói. (pass) | Cảm biến không phát hiện khói. |
| regression | The router forwards packets between networks. | Bộ định tuyến chuyển tiếp các gói tin giữa các mạng. | Các tuyến đường đi tới giữa các kênh. (pass) | Bộ định tuyến chuyển tiếp các gói tin giữa các mạng. |
| regression | The package weighs 2.5 kilograms, not 25. | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Gói tin này là gói phân bón, không phải 25. (blocked) | Kiện hàng nặng 2,5 kg, không phải 25 kg. |
| regression | The pump operates at 12:05, not 12:50. | Máy bơm hoạt động lúc 12:05, không phải 12:50. | Máy bơm lúc 12 giờ05, không phải 12 giờ rưỡi. (blocked) | Máy bơm hoạt động lúc 12:05, không phải 12:50. |
| regression | The sample contains 1.5 grams of salt. | Mẫu chứa 1,5 gam muối. | Mẫu này chứa những hộp đựng muối. (blocked) | Mẫu chứa 1,5 gam muối. |
| new | The firewall does not block incoming connections. | Tường lửa không chặn các kết nối đến. | Không thể chặn kết nối. (pass) | Tường lửa không chặn các kết nối đến. |
| new | The router forwards packets to the next hop. | Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp. | Các tuyến đường sẽ hướng về phía trước. (pass) | Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp. |
| new | The smoke detector doesn't detect smoke. | Máy dò khói không phát hiện khói. | Khói không phát tín hiệu. (pass) | Máy dò khói không phát hiện khói. |
| new | The parcel weighs 3.75 kilograms, not 37. | Kiện hàng nặng 3,75 kg, không phải 37 kg. | $ 3.75 nhơn, không phải 37. (blocked) | Kiện hàng nặng 3,75 kg, không phải 37 kg. |
| new | The meeting starts at 09:20, not at 09:40. | Cuộc họp bắt đầu lúc 09:20, không phải 09:40. | Buổi họp bắt đầu lúc 20 giờ, không phải lúc:40. (blocked) | Cuộc họp bắt đầu lúc 09:20, không phải 09:40. |
| new | The sample contains 3.25 grams of sugar. | Mẫu chứa 3,25 gam đường. | Mẫu chứa 3.25 gram đường. (pass) | Mẫu chứa 3,25 gam đường. |
| new | The camera uses a lens. | Máy ảnh sử dụng một thấu kính. | Cái máy quay này sử dụng một cái máy. (pass) | Máy ảnh sử dụng một thấu kính. |
| abstain | The firewall sometimes blocks incoming connections. | Tường lửa đôi khi chặn các kết nối đến. | Thỉnh thoảng có những khối ngăn chặn liên kết. (pass) | Abstained |
| abstain | The river bank was flooded after heavy rain. | Bờ sông bị ngập sau trận mưa lớn. | Nước sông ngập tràn sau cơn mưa lớn. (pass) | Abstained |
| abstain | The telescope uses a mirror? | Kính thiên văn sử dụng một tấm gương à? | Kính thiên văn trong gương? (pass) | Abstained |

All 15 supported controlled compositions (8 regression, 7 new combinations) match their written references and pass the fact guard; all three deliberately out-of-scope examples abstain. The three new negated/technical cases (firewall, router, smoke detector) fix actual model errors; new parcel and meeting facts were blocked in OptimaMT, now retained; new sugar example is acceptable in both; camera/lens meaning is recovered. This is evidence for only this closed grammar, not a 15/15 general translation quality score. For arbitrary speech the original model still fails some meaning even when numerical checks pass; neither model nor rule output is presented as human-reviewed.

## Integration and browser evidence

Computed rule suggestions are available in bilingual captions immediately, without fetching a model. Explicit saved learner translations take precedence, including previously saved model answers as the learner's choice. Rule results only attach to the exact timed source; a joined sentence may be used for study but not projected into a cue. For unsupported structures, the existing OptimaMT and optional M2M100 paths stay unchanged, with explicit model download consent. The single-cue editor permits using, editing and saving a structured suggestion with dedicated provenance. Exact matches are recomputed on reload; saved edits persist. No new verified language pairs.

**107/107 Node tests**, lint, Next typegen, typecheck, build and diff check passed. The Chromium test loaded an original SRT with seven new supported sentences and two abstentions; all seven displayed instantly, saved rule origin and reload worked, learner edit took precedence, unsupported French isolated, no model request/POST in structured flow, and keyboard/390px dark/1280px light/reduced motion tested. The 10-cue regression now displays eight rule outputs immediately and runs real OptimaMT for the remaining two; nine have acceptable meanings by manual comparison, river bank remains wrong. This is a controlled sample, not an accuracy estimate. Batch consent/pause/resume/correction/reload and saved-translation/review regressions passed. Separate publisher-caption live checks loaded 82/41/42 timed NASA cues and cached reopen, not live playback or arbitrary YouTube ingestion. No new paid service, no broad model upgrade, no claim of all-device verification.
