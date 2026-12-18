# Word and phrase inference comparison — 2026-12-18

The existing public OptimaMT/en-vi q8 model ran on CPU in GitHub Actions, with the same full-sentence repair/fact guard used in the product. `scripts/benchmark-word-translation.mjs` emits raw outputs and references; long repeated outputs are abbreviated below. No remote inference service. Word usability guard detects empty, overlong or three consecutive repeated tokens; passing it is **not semantic validation**.

| Input | Vietnamese reference | Raw model output | Existing/guarded result | Original LinguaFlow glossary suggestion (with example context) |
|---|---|---|---|---|
| blocks | chặn | _ bởi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi mỗi … (truncated) | Blocked | — |
| firewall | tường lửa | Bình | Unverified suggestion | tường lửa |
| network | mạng | mạng mạng mạng không mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng mạng… (truncated) | Blocked | mạng |
| network traffic | lưu lượng mạng | mạng mật mậtS thông qua mậtSS trong mậtSS trong mậtSS trong mật trongy qua qua qua qua qua qua qua qua qua qua qua qua qua qua qua… (truncated) | Blocked | lưu lượng mạng |
| unauthorized network traffic | lưu lượng mạng trái phép | Đồng bộ quai mật | Unverified suggestion | lưu lượng mạng trái phép |
| bank | ngân hàng / bờ (ngữ cảnh) | (empty) | Blocked | bờ sông |
| river bank | bờ sông | Ngân | Unverified suggestion | bờ sông |
| mirror | gương | áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp áp á… (truncated) | Blocked | gương |
| not authorized | không được phép | Không có không sẵn chính trường trường không tham không tham không, không có bộ khởi khởi khởi không, không không có tập không tha… (truncated) | Blocked | — |
| The telescope uses a mirror. | Kính thiên văn sử dụng một tấm gương. | Kính thiên văn trong gương. | Kính thiên văn sử dụng một tấm gương. | — |
| The train leaves at 7:15, not 7:50. | Tàu khởi hành lúc 7:15, không phải 7:50. | Tàu khởi hành lúc 7:15, không phải là 1 giờ 50. | Tàu khởi hành lúc 7:15, không phải 7:50. | — |
| The package weighs 2.5 kilograms, not 25. | Kiện hàng nặng 2,5 kg, không phải 25 kg. | Gói tin này là gói phân bón, không phải 25. | Gói tin này là gói phân bón, không phải 25. **blocked** | — |
| The firewall blocks unauthorized network traffic. | Tường lửa chặn lưu lượng mạng trái phép. | Các rào chắn đường giao thông. | Các rào chắn đường giao thông. | — |
| The server does not accept connections from outside the network. | Máy chủ không chấp nhận kết nối từ bên ngoài mạng. | Máy chủ không chấp nhận kết nối từ bên ngoài mạng. | Máy chủ không chấp nhận kết nối từ bên ngoài mạng. | — |

The isolated word/phrase model is unreliable on this set: six of nine short inputs were empty, repetitive or too long and blocked; the remaining three were wrong in meaning. In particular *firewall* → “Bình”, *river bank* → “Ngân”, *mirror* loops. The full-sentence model retains previous results: telescope/train repairs, acceptable server negation, weight blocked, firewall still wrong. No broad success claim, no change to automatic full-sentence model.

Implementation decision: use a small original authored English→Vietnamese glossary only when the term and any required context match, label its provenance separately from model/learner suggestions, and decline ambiguous context (e.g. bank with both river and loan cues). No general dictionary, no translated meaning fabricated from the rule engine, no claim of additional language-pair validation. Glossary definitions are original short explanations, not scraped or copied. Unknown words retain explicit local model consent and manual editing; repetitive/empty model results never become answers automatically. Saving preserves the actual original subtitle and pair; legacy candidate placeholders remain editable but are not answers in review.

Benchmark and browser candidate: https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50250060581
