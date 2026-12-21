# Master Development Status

**Updated:** 2026-12-21 (Technical relation translation)
**Authoritative tracker:** paired with [MASTER-PRODUCT-SPECIFICATION.md](./MASTER-PRODUCT-SPECIFICATION.md)

## Dịch quan hệ kỹ thuật theo cấu trúc và clip mới (2026-12-21)

- [Bảng đầu ra model thật và tham chiếu](reports/TECHNICAL-RELATIONS.md): 13 mẫu trước + 15 tổ hợp/đối chứng mới, OptimaMT và M2M100 q8 CPU. Thêm cấu trúc khép kín ghép chủ thể/hành động/tân ngữ, quá khứ/phủ định router, mật khẩu hết hạn theo số/đơn vị thời gian, switch kết nối thiết bị mạng và cấm ngắt kết nối trước/đến khi hoàn tất. 4 mẫu primary sai trước nay khớp tham chiếu; 11 mẫu ngoài quy tắc trước đạt 6 đúng nghĩa, 5 chỉ hiện gốc. 15 mẫu mới primary 12 khớp (10 cấu trúc kỹ thuật, giờ và gam theo quy tắc cũ), 1 công tắc đèn đúng nghĩa từ model, 2 ngoài cấu trúc bị chặn vì sai thuật ngữ. Alternate vẫn sai công tắc đèn, 12 khớp nhờ cấu trúc và 2 bị chặn. Không tính câu gốc là đúng, không dùng tỷ lệ mẫu nhỏ để công bố chất lượng chung; cấu trúc không phải lookup câu mẫu, không đoán phần ngoài phạm vi; kiểm tra thuật ngữ model chỉ là tín hiệu, không bảo đảm nghĩa. Không đổi model mặc định.
- [CI 50869902135](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50869902135) đạt **130/130 Node**, lint, typegen/typecheck, diff, build, 3 Chromium scripts. WAV eSpeak tự tạo + SRT tự soạn: “The router did not forward a packet.” → “Bộ định tuyến đã không chuyển tiếp một gói tin.”; “The temporary password expires after 12 hours.” → “Mật khẩu tạm thời hết hạn sau 12 giờ.”. Cả phụ đề và Học câu khớp, lưu bàn phím, phát đoạn thực dừng đúng khoảng, reload giữ bản lưu và audio. Mobile dark/desktop light reduced motion, không tải model/POST ngoài ở clip cấu trúc. Hồi quy suy luận model thật (khóa riêng alternate đúng sau khi primary bị chặn), 11 câu cấu trúc cũ, không đoán 2 câu, sửa tay, cách ly cặp ngôn ngữ đạt. Chưa xác minh YouTube live mới/ASR hay dịch ngữ cảnh tổng quát. Tiếp tục ưu tiên link-first và dịch ngoài phạm vi.

## Khôi phục import gián đoạn (2026-12-21)

- Runtime phụ đề do import tạo có dấu metadata hợp lệ chính xác. Khi lỗi ghi danh sách bài sau khi lưu cue, chỉ khôi phục đúng runtime cùng metadata/cue không đổi của lần import đó; không xóa/ghi đè bài, runtime hoặc media có sẵn. Backup v1 cũ vẫn dùng được. Import thay dữ liệu học sau xác nhận và chờ localStorage + một giao dịch mirror IndexedDB (cả migration markers). Lỗi ghi/giao dịch được bắt thì hoàn tác snapshot local do lượt nhập viết; không báo hoàn tất khi lỗi và cảnh báo nếu không thể xác minh hoàn tác. Bài mới đã lưu có thể còn sau lỗi ở giai đoạn dữ liệu học, retry bỏ qua bài đã có. Không cam kết nguyên tử xuyên hai kho lưu trữ khi tắt trình duyệt, nhiều tab chỉnh đồng thời hoặc hết dung lượng không thể hoàn tác.
- [CI 50858106486](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50858106486) đạt **128/128 Node**, lint, typegen/typecheck, diff, build, 3 Chromium scripts. Fixture riêng cho mỗi lần lỗi ghi `linguaflow:lessons` sau IndexedDB cue, `linguaflow:saved-sentences`, mirror giao dịch `saved_sentences.put` (abort cả clear); cả 3 báo chưa hoàn tất, giữ câu có sẵn ở 2 kho, reload/thử lại/reload mở đúng một bài và câu đã nhập, Blob và cue runtime có sẵn/orphan giữ nguyên. Kiểm tra hủy/trùng/file lỗi/v1 cũ và mobile dark/desktop light reduced motion. Hồi quy WAV tự tạo + SRT với hai câu cấu trúc trước khớp, phát đoạn thực, reload/khôi phục thiếu media; hồi quy model thật/lưu/sửa/ôn tập đạt. Không phải kiểm thử quota thật, YouTube live hay ASR mới. [Bằng chứng](reports/BACKUP-STORAGE-RECOVERY.md). Hai ca checkpoint đã qua; quay lại luồng học và lỗi ngữ nghĩa ngoài quy tắc, chưa hoàn thành đặc tả.

## Đối chiếu mô hình Anh–Việt ngoài quy tắc (2026-12-21)

- [Đầu ra thật và tham chiếu](reports/MODEL-FACT-AUDIT.md): 2 mẫu hồi quy, 11 mẫu mới với OptimaMT và M2M100 q8 chạy CPU. Primary đúng nghĩa 2/11 mẫu mới; chặn 5 bản sai trước đây (khóa riêng, dòng điện, cầu dao, miligam, thời điểm 11:40 p.m.), vẫn còn 4 sai (router/chuyển tiếp, mật khẩu hết hạn, switch/router, ngắt kết nối). Hai hồi quy khớp tham chiếu theo quy tắc cũ. M2M100 cho đúng câu khóa riêng; giữ dòng điện nhưng câu chưa tự nhiên, sai chủ thể câu miligam. Không tính hiện câu gốc là đúng dịch. Thêm kiểm tra dữ kiện và thuật ngữ chung, không hardcode câu mới, không đổi engine mặc định và không kết luận độ chính xác tổng quát.
- [CI ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50847042328) đạt **128/128 Node**, lint, typegen/typecheck, diff, build, hai Chromium scripts. Audio eSpeak tự tạo thực sự phát, SRT tự soạn (không ASR): hai dòng sai primary giữ gốc với cảnh báo, Học câu có lỗi rõ, M2M100 chọn rõ ràng cho đúng khóa riêng, lưu và phát đoạn đúng khoảng, reload giữ bản dịch và audio; dòng dòng điện vẫn chỉ hiện gốc. Hồi quy có sửa tay, bản mô hình cũ không vào ôn tập, cách ly cặp, bàn phím, 390px dark/1280px light reduced motion, không POST ra ngoài. Chưa test YouTube live mới. Cần tiếp tục lỗi ngữ nghĩa còn lại và thử câu mới, chưa đạt toàn bộ đặc tả.

## Sao lưu và khôi phục bài phụ đề trên thiết bị (2026-12-21)

- Settings xuất JSON phiên bản 1 mở rộng có bài nhập và cue gốc, giữ ID, thời gian, nguồn phụ đề, ngôn ngữ và bản dịch đã lưu; import xác nhận thay dữ liệu học như trước, thêm transcript chưa tồn tại và không ghi đè bài/tệp đã lưu hoặc runtime trùng ID. File cũ không có transcript vẫn đọc được. Không đưa media, model, bản dịch cache vào backup; khi khôi phục bài audio trên trình duyệt mới, vẫn đọc được lời thoại nhưng không chấm luyện nghe khi thiếu audio. Không tự tải/đồng bộ dữ liệu. Nếu lưu metadata thất bại sau khi lưu cue, có thể còn runtime chưa gắn bài; chưa kiểm thử lỗi quota giữa chừng và không tuyên bố sao lưu toàn bộ media hay mọi dữ liệu.
- [CI ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50833924967) đạt **125/125 Node**, lint, Next typegen/typecheck, diff check, build và 3 luồng Chromium. Lỗi CI đầu do ubuntu-latest chuyển 26.04/Playwright 1.55 không hỗ trợ, sửa pin Ubuntu 24.04 trong workflow ứng viên. Fixture transcript dán có thời gian ước tính, giữ câu kính thiên văn và tàu 7:15/7:50, xuất/import trình duyệt sạch, hủy, trùng ID, file sai/cũ, reload, 390px dark/1280px light reduced motion, playlist hồi quy. Tệp WAV tự tạo eSpeak thực sự phát, SRT tự soạn (không ASR), lưu/lấy lại câu và thời gian, giới hạn phát đoạn, import không có audio và tắt nút luyện nghe; không POST ra ngoài. Không xác minh YouTube live mới.
- Hai câu mới trong WAV: “The router does not forward packets to the next hop.” → “Bộ định tuyến không chuyển tiếp các gói tin đến nút kế tiếp.”; “The meeting starts at 14:10, not 14:45.” → “Cuộc họp bắt đầu lúc 14:10, không phải 14:45.”. Cả phụ đề và Học câu thực tế khớp tham chiếu 2/2, không có câu chỉ hiện gốc trong hai mẫu. Thêm đối chiếu chạy hàm cục bộ riêng “The sample contains 8.75 grams of salt.” → “Mẫu chứa 8,75 gam muối.” khớp; không đổi engine hay công bố chất lượng tổng quát. Chưa thử model mới trong lượt này. Tiếp theo kiểm tra lỗi lưu giữa chừng và mẫu dịch ngoài phạm vi quy tắc, ưu tiên luồng nguyên vẹn.

## Duy trì bài YouTube/playlist khi tạo phụ đề từ tệp trên thiết bị (2026-12-18)

- Từ link video, picker playlist, danh sách đã lưu hoặc lỗi thiếu phụ đề, chọn tệp âm thanh/video có quyền sử dụng, giữ đúng ID YouTube, vị trí playlist và cặp ngôn ngữ. Không gọi provider khi chọn trực tiếp đường này. Mở cùng workspace học, tải Whisper chỉ khi đồng ý, tạo bản nháp có mốc thời gian, nghe/chỉnh/chấp nhận trước khi học; lưu đúng nguồn AI và mở lại bài/tệp qua thư viện hoặc playlist. Link nguồn YouTube chỉ tham chiếu: luôn phát tệp cục bộ, không tự đồng bộ mốc với bản YouTube, không trộn phụ đề extension hoặc trình phát NASA; nếu tệp không còn thì cảnh báo và giữ văn bản đã lưu. Tệp khác cần tạo bài mới để không gắn mốc cũ vào audio khác. Không tự tải audio YouTube và không phát sinh chi phí. Tệp vẫn lưu IndexedDB như luồng nhập local có sẵn; chưa có backup toàn bộ media.
- **120/120 test Node**, lint, Next typegen/typecheck, build, diff check, [7 Chromium scripts](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50401811707) đạt. Fixture playlist và API báo catalog_only; tệp WAV được trích từ WebM chính thức NASA (không phải tải từ YouTube). Tiny.en thực sự nhận dạng đúng 19 từ tham chiếu, chỉ khác viết hoa Moon/moon; kiểm tra quyền sử dụng, từ chối tải model, tệp rỗng, đổi URL/video hủy chọn cũ, nghe từ mốc, sửa/xác nhận, reload, quay lại playlist không gọi provider lại, không nhúng YouTube vào bài local, bàn phím, 390px/dark và 1280px/light, reduced motion, không POST ngoài trong fixture. Hồi quy nhận dạng local, SRT fallback, playlist (82 cue NASA live) và dịch/lưu/ôn đạt. Không xác minh đồng bộ mốc với YouTube live, mọi URL hay ASR các ngôn ngữ khác.
- Đối chiếu đầu ra thật trong Chromium: 11 câu cấu trúc khớp tham chiếu; 8/10 câu fixture batch khớp chính xác (kính thiên văn, lịch tàu 7:15/7:50, phủ định, số đo, thuật ngữ), OptimaMT thực sự dịch đúng nghĩa câu cấm mở cửa tàu, trường hợp river bank bị chặn rõ thay vì hiện dịch sai, hai nghĩa charge khớp tham chiếu. Đây là hồi quy của cách dịch hiện có, không thêm model hoặc công bố thêm cặp dịch tự động. Kết quả mẫu không phải tỷ lệ chính xác tổng quát.

## Đồng nhất Dịch trong Học câu với phụ đề (2026-12-18)

- Nút Dịch ưu tiên bản đã lưu đúng câu/mốc/cặp còn dùng được, rồi cùng bộ quy tắc cấu trúc/ngữ cảnh gần có kiểm tra dữ kiện như phụ đề; chỉ gọi OptimaMT nếu quy tắc không khớp và người học đồng ý tải. Với câu ghép đã nhận diện, mặc định dịch câu đầy đủ và ghi đúng phạm vi lưu; vẫn có nút dịch riêng đoạn gốc. Giữ nhãn nguồn và dấu hiệu ngữ cảnh; M2M100 vẫn đối chiếu tùy chọn, cặp chưa hỗ trợ hiện rõ thông báo. Không tự thay bản đã lưu: nếu bản mô hình khác gợi ý quy tắc thì cho đối chiếu, nếu không qua kiểm tra thì giữ bản cũ để sửa và chỉ lưu bản mới khi người học bấm Lưu. Kiểm tra chung cho phụ đề và Học câu; không lấy ngữ cảnh xa hoặc áp dụng quy tắc câu ghép ngoài phạm vi đã nhận diện.
- [Đối chiếu 13 mẫu thực tế](reports/UNIFIED-TUTOR-TRANSLATION-BENCHMARK.md) OptimaMT q8/M2M100 q8, quy tắc cho 10/10 mẫu được chọn khớp tham chiếu. Hai câu kính thiên văn/giờ tàu có sửa lỗi từ trước; firewall cũ sai thành “Các rào chắn đường giao thông.”, nay nút Dịch cho đúng gợi ý tường lửa như phụ đề. Mẫu mới server phủ định, sensor, xe buýt 18:35/18:45, 7,25 gam cát, dòng điện và hai nghĩa charge đạt tham chiếu bằng quy tắc. Ngoài phạm vi, OptimaMT giữ nghĩa phủ định cửa tàu, chặn river bank và điện áp sai; M2M100 giữ số liệu điện áp nhưng chưa đáng tin với bờ sông. Không đổi model/cặp đã xác minh, không phải tỷ lệ chính xác tổng quát.
- **120/120 test Node**, lint, Next typegen, typecheck, build, diff check, [8 luồng Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50383827749) đạt. Fixture SRT tự biên soạn: 11 câu cấu trúc (4 tổ hợp mới), port/charge theo ngữ cảnh, câu ghép kính thiên văn/giờ, nút dịch riêng đoạn từ chối tải không gửi model, cặp French thông báo chưa hỗ trợ, nguồn bản lưu chính xác sau reload, tự sửa/lưu/ôn, bàn phím, 390px/dark và 1280px/light, reduced motion. Suy luận ONNX thật cho phủ định, chặn số liệu/thuật ngữ sai, đối chiếu M2M100 có đồng ý, hồi quy batch/ghép, xóa gói model vẫn giữ bản đã lưu, không POST ngoài trong các test fixture liên quan. Chưa xác minh video YouTube bất kỳ live mới hoặc dịch tổng quát; không phát sinh dịch vụ trả phí.

## Kiểm tra thiếu thuật ngữ khi dịch và phục hồi trong bài (2026-12-18)

- [Bảng 12 câu đối chiếu đầu ra thật](reports/MODEL-TARGET-PREFIX-BENCHMARK.md): OptimaMT q8, Xenova OPUS q8 (cùng 24 kết quả với OptimaMT có/không tiền tố), M2M100 q8. Tiền tố `>>vie<<` sửa giờ tàu nhưng không sửa nghĩa kính thiên văn, bờ sông, mã hóa và đơn vị; không đổi mặc định. M2M100 giữ đúng nghĩa mã hóa, số đo điện áp, kPa và câu phủ định mở cửa, vẫn sai bờ sông/thủy ngân/kính thiên văn. Không thêm dịch vụ, model hoặc cặp ngôn ngữ đã xác minh.
- Kiểm tra thiếu tín hiệu từ/đơn vị hẹp cho river bank, optical instrument, encrypt (file/data/message), mercury (battery), kPa và volts. Không hiển thị/lưu gợi ý mô hình bị chặn; giữ câu gốc, nêu thuật ngữ tiếng Việt để chỉnh hoặc dùng gói đối chiếu tùy chọn đã có. Áp dụng OptimaMT/M2M100, cache, phụ đề riêng/ghép và bản lưu mô hình cũ; bản nhập tay không bị chặn bởi heuristic thuật ngữ. Sổ tay giữ bản gốc đã lưu có cảnh báo và sửa được; tạm không đưa câu mô hình đó vào ôn cho đến khi chỉnh. Đây là kiểm tra thiếu tín hiệu, không phải xác minh ngữ nghĩa; có thể cảnh báo nhầm cách diễn đạt khác và bỏ sót lỗi ngoài phạm vi. Gói model đã tải sẵn vẫn ghi ready khi từ chối một câu.
- **118/118 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50373236877) đạt. Fixture SRT tự biên soạn, suy luận ONNX thật: 2 câu quy tắc khớp, 2 câu mô hình giữ nghĩa, 5 cảnh báo thuật ngữ và 1 sai số thập phân. Sửa/lưu câu bờ sông, tải M2M100 sau đồng ý, lưu hai câu mã hóa và kPa giữ nghĩa đúng, notebook/ôn tập bản cũ sửa được, reload, cặp khác không lẫn, bàn phím, 390px/dark và 1280px/light, reduced motion, không POST ngoài; hồi quy batch/ghép/lưu-ôn đạt. Bản dịch model firewall trong Học câu vẫn sai nếu người dùng không chọn gợi ý cấu trúc có sẵn; chưa xác minh dịch tổng quát hoặc YouTube live mới. Không phát sinh dịch vụ trả phí.

## Dán bản chép lời có mốc giờ, không cần tệp hoặc provider (2026-12-18)

- Thêm đường dự phòng trực tiếp từ URL video, picker playlist, playlist đã lưu và trạng thái không tìm được phụ đề: người học có thể sao chép bản chép lời hiển thị mà mình có quyền sử dụng, dán theo dạng mốc phút:giây/giờ:phút:giây riêng dòng hoặc cùng dòng, nhập mốc kết thúc sau mốc cuối, kiểm tra và xác nhận tạo bài. Từ chối mốc trùng/đảo, văn bản không mốc, đoạn trống và vượt giới hạn; đổi video xóa lựa chọn cũ. Không bắt buộc SRT/VTT, không tự tải bản chép lời YouTube, không gọi provider khi chọn đường dán trực tiếp. Bài gắn đúng URL, cặp ngôn ngữ, tổng quan từ lời thoại, điều hướng playlist và cache; không ghi đè bài trước.
- Giữ nguồn `pasted-start` ở từng đoạn. Mốc bắt đầu do người học cung cấp; mốc kết thúc dùng để hiển thị là ước tính theo mốc kế hoặc mốc cuối do người học nhập. Hiển thị cảnh báo sau reload; không dùng khoảng cách ước tính để ghép câu hoặc suy nghĩa từ đoạn liền, không ghi điểm nghe/nói theo đoạn khi chỉ có mốc bắt đầu. Vẫn học câu, dịch, lưu và ôn tập; có thể nhập SRT/VTT chính xác để luyện theo đoạn. Bản chép lời lưu trên máy, trình phát YouTube vẫn kết nối bên ngoài. Không tăng quyền extension hoặc bật API/chi phí mới.
- **117/117 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50363200113) đạt. Fixture lời thoại tự biên soạn, không phải bản chép lời thật của video, callback IFrame giả lập: nhập trực tiếp không gọi API, kiểm tra lỗi/mốc cuối, thay đổi video, fallback playlist, reload/cache, hiển thị giới hạn nghe/nói, bàn phím, 390px/dark, 1280px/light, reduced motion. Chặn lưu lượng ngoài của fixture; không phát hiện gửi lời thoại ra ngoài. Các lượt trước khi cô lập hoàn toàn fixture ghi nhận POST telemetry từ player YouTube/Google, không chứa các chuỗi lời thoại thử; không tuyên bố trình phát thật không gửi telemetry. Hồi quy nguồn NASA **live** 82/41/42 đoạn, SRT fallback và playlist đạt.
- Đối chiếu trong Chromium: hai câu kính thiên văn/lịch tàu của bài dán khớp tham chiếu bằng quy tắc hiện có, lưu và mở lại bản kính thiên văn. Hồi quy batch thực sự chạy OptimaMT cho hai câu ngoài quy tắc: phủ định cửa tàu “Đừng mở cửa cho đến khi tàu dừng lại.” giữ nghĩa; river bank vẫn sai chi tiết bờ sông (“Nước sông ngập tràn sau cơn mưa lớn.”). 8/10 câu còn lại khớp tham chiếu bằng quy tắc, gồm số đo, giờ và thuật ngữ; 7 tổ hợp quy tắc mới từ bộ hồi quy khác đạt và hai trường hợp từ chối đúng. Không đổi model, không công bố thêm cặp hoặc tỷ lệ chính xác tổng quát. Chưa xác minh thao tác sao chép từ YouTube live hay transcript tự động mọi link/playlist.

## Nối tiếp bài học từ playlist (2026-12-18)

- Sau khi chọn tạo bài từ playlist, lưu danh sách ID hợp lệ, vị trí gốc và lựa chọn gần nhất trên thiết bị. Trong bài có phụ đề đã mở thành công, điều hướng sang video trước/sau (bỏ vị trí ID không hợp lệ) hoặc quay về danh sách; reload vẫn giữ lựa chọn. Quay lại thư viện không tải IFrame lại hoặc gọi dịch vụ phụ đề cho đến khi người học bấm mở bài hay cập nhật danh sách. Tái sử dụng bài đã có transcript theo mục tiêu ngôn ngữ hiện hành; lỗi vẫn có phục hồi cho đúng video, nhập SRT/VTT hợp lệ gắn đúng bài và tiếp tục danh sách. Không tự tạo tiêu đề, số hoàn thành hay chỉ số thành thạo, không gọi hàng loạt API. Chỉ lưu **một playlist gần nhất** như bộ nhớ điều hướng (không nằm trong export), không thay đổi dữ liệu bài học; không phải khóa học hoàn chỉnh hay tải cả playlist.
- **115/115 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50349701242) đạt. Fixture callback IFrame 3 vị trí (1 ID sai) kiểm tra lỗi/retry, bàn phím, lựa chọn, chuyển video qua hai đầu, reload, không gọi API khi điều hướng, hồi phục bằng SRT gốc fixture và tái mở bài NASA không gọi API mới; 390px/dark và 1280px/light, reduced motion. Caption NASA **live** 82 đoạn trong luồng playlist, hồi quy ba nguồn thật 82/41/42 đoạn; fallback riêng fixture đạt. SRT fixture không phải lời thoại thật của video không có phụ đề. Không kiểm chứng mới phụ đề Professor Messer hay phát YouTube live, chưa giải quyết mọi playlist; không dùng lượt provider, không thêm cặp dịch đã xác minh.

## Dịch tự động theo câu đầy đủ thay vì mảnh phụ đề (2026-12-18)

- Câu tiếng Anh liền nhau có dấu hiệu rõ, tối đa 3 đoạn, khoảng nghỉ tối đa 1 giây, không chồng lấn, tối đa 18 giây/240 ký tự; cho thêm số + đơn vị khối lượng khi nối sau weighs/contains. Nếu nhận diện được câu đầy đủ, phụ đề song ngữ hiển thị **một bản dịch riêng có khoảng thời gian**; giữ nguyên mọi đoạn/mốc nguồn, không gán bản dịch cả câu cho từng mảnh. Các gợi ý cấu trúc có sẵn tức thì; Dịch toàn bộ hoặc Bật phụ đề tiếng Việt chỉ suy luận một lần cho mỗi câu ghép chưa có đáp án, dùng model cũ sau đồng ý tải. Mảnh dịch model cũ không bị xóa nhưng không hiển thị như bản dịch độc lập nếu thuộc câu ghép; bản lưu chính xác theo đoạn vẫn được ưu tiên. Phân biệt số đoạn dịch riêng và số đoạn thuộc câu đầy đủ, chặn số sai trên cả câu, có thể dùng gợi ý/chỉnh/lưu ngay trong Học câu để ôn. Bản dịch model lưu theo ID nhóm, văn bản và cặp ngôn ngữ; lỗi chặn lưu trong phiên. Ẩn phụ đề khi đồng hồ rơi ngoài mốc. Không đổi model/cặp đã xác minh.
- [Đối chiếu thật 14 trường hợp](reports/JOINED-CAPTION-TRANSLATION-BENCHMARK.md): dịch riêng mảnh lặp tới 1.274 ký tự với kính thiên văn; dịch ghép + quy tắc cho 10 mẫu có phạm vi đạt nghĩa (9 khớp nguyên văn tham chiếu, 1 thêm từ chỉ số nhiều). Model ghép vẫn sai firewall/router/khói, bỏ nghĩa bờ sông và quang học, 4/14 bị chặn dữ kiện. Đây là mẫu có chủ đích, không phải tỷ lệ chính xác tổng quát. Không dùng API tính phí.
- **114/114 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50339691490) đạt. Fixture SRT 11 đoạn + WAV im lặng tạo tại test (đồng hồ/tua thật, không phải âm thanh lời thoại thực tế): 7 đoạn thuộc 3 câu có gợi ý không tải model, sau đồng ý OptimaMT thật dịch đúng nghĩa câu phủ định mở cửa, câu watt bị chặn toàn nhóm, sửa giờ, lưu và tải lại, không trộn French, bàn phím/mobile dark/desktop light/reduced motion, không POST ngoài. Hồi quy batch, lưu/ôn câu, ngữ cảnh bank/port và luyện nghe đạt. Chưa kiểm chứng nguồn YouTube live mới, không gán bản dịch câu ghép thành phụ đề từng từ hoặc công bố thêm cặp ngôn ngữ.

## Dịch theo ngữ cảnh gần và lưu nghĩa theo mốc (2026-12-18)

- Gợi ý Anh–Việt hẹp cho bank/current/port/charge theo đoạn liền kề cách tối đa 1,5 giây, không chồng lấn, câu ngắn; mâu thuẫn, xa hoặc cấu trúc ngoài phạm vi không đoán. Hiển thị ngay trong phụ đề và cho chọn/chỉnh/lưu trong bài, có đoạn làm căn cứ ở Học câu; nghĩa từ dùng bảng thuật ngữ nhỏ. Câu giống nhau ở hai mốc lưu riêng nghĩa; câu ghép giữ ID nhóm và lịch ôn tập đã có. Không tải model hoặc gọi API cho quy tắc; gợi ý chưa xác minh.
- [Đối chiếu 15 câu thật](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50328391977) ([bảng kết quả](reports/CONTEXTUAL-TRANSLATION-BENCHMARK.md)): OptimaMT q8 và Qwen2.5-0.5B-Instruct q4 CPU, có các câu kính thiên văn, giờ tàu, phủ định, số đo và thuật ngữ. 8/8 câu chủ đích thuộc phạm vi quy tắc khớp tham chiếu, 6 sửa lỗi nghĩa từ mô hình cũ; 2 vốn có nghĩa chấp nhận được. Qwen sai kính thiên văn, tàu, giờ và nghĩa theo ngữ cảnh nên không tích hợp. Không phải tỷ lệ chính xác chung; không thêm cặp ngôn ngữ xác minh.
- **111/111 test Node**, lint, Next typegen, typecheck, build, diff check, Chromium ứng viên đạt: fixture SRT hai câu port giống nhau, chọn gợi ý bằng bàn phím, sửa/lưu độc lập, reload, đoạn xa từ chối, 390px/dark và 1280px/light, reduced motion, không truyền model; nghĩa từ kiểm chứng unit test. Hồi quy lưu câu ghép, model OptimaMT thật, sửa sai, ôn tập và quy tắc cấu trúc đạt. Không kiểm chứng YouTube live mới; dịch tổng quát và cặp khác vẫn chưa đạt.

## Tạo và duyệt phụ đề từ âm thanh cục bộ thật (2026-12-18)

- Tệp video/audio hợp lệ có thể tạo **bản nháp** Whisper trên thiết bị sau đồng ý tải gói, không upload. Bài tiếng Anh cho chọn Tiny.en thử nghiệm (mặc định được đề xuất) hoặc Tiny đa ngôn ngữ cũ; các nguồn khác giữ gói cũ. Gói tiếng Anh có session giải phóng sau suy luận. Dùng đúng mốc thời gian hợp lệ (bỏ mốc thiếu/âm/vượt thời lượng; sai số làm tròn nhỏ ở cuối được chặn theo thời lượng). Bản nháp không thay transcript hiện tại: chọn đoạn, nghe từ mốc, chỉnh text, bỏ trống thì không áp dụng, xác nhận dùng/thay hoặc hủy. File và ngôn ngữ không bị tráo trong bản nháp; chỉnh sửa mới có hiệu lực khi chấp nhận; nhãn nguồn AI chưa xác minh còn sau reload. Bản nháp chưa áp dụng chỉ tồn tại trong phiên.
- [Đối chiếu 3 model thật](reports/ASR-QUALITY-BENCHMARK.md): 5 câu eSpeak gốc về kính thiên văn, lịch tàu, phủ định, số đo, firewall và 7,333 giây giọng người thật NASA. Tiny đa ngôn ngữ 28/52 lỗi từ; Tiny.en và Base.en cùng 15/52 theo chuẩn hóa đơn giản. Cả ba đúng 19 từ mẫu NASA; Tiny.en vẫn sai kính thiên văn/giờ tàu/firewall, nên không tự xác nhận độ chính xác. Chọn Tiny.en vì kết quả mẫu tốt hơn gói cũ và kích thước cùng nhóm; không chọn Base.en lớn hơn. Đây là ASR, **không phải chất lượng dịch** hoặc tỷ lệ chính xác toàn bộ. Luyện nói giữ gói Tiny đa ngôn ngữ cũ, không công bố ngôn ngữ mới.
- **109/109 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50315951871) đạt. Tệp WAV trích đúng đoạn NASA thật từ WebM công khai (không lấy file YouTube) nhập như người học: Tiny.en thực sự chạy, 19 từ khớp tham chiếu khi bỏ hoa/thường, từ chối tải không gửi yêu cầu model, đồng ý, sửa, nghe từ mốc, áp dụng và reload, hủy bản thay thế giữ nguyên transcript; 390px/dark, 1280px/light, reduced motion, bàn phím, không POST ra ngoài. Hồi quy ghi âm bằng fixture mic thực và model Tiny thật vẫn cho kết quả chưa tốt; NASA WebM 82 cue live phát/seek thành công như trước. Chưa kiểm chứng nhận dạng mọi file, tiếng nói người học trực tiếp, Safari/Firefox hay tự lấy audio từ link YouTube bất kỳ; không đổi model dịch/cặp đã kiểm chứng, không bật dịch vụ tính phí.

## Phát video trực tiếp từ nguồn nhà xuất bản khi YouTube bị chặn (2026-12-18)

- Với **How NASA Unlocks the Moon’s Mysteries** (YouTube `vUQAc0RYjzc`), dán link như cũ rồi chọn “Phát từ NASA” trong bài. Dùng đúng WebM do [NASA công bố cạnh bản YouTube và phụ đề](https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/), giữ nguồn và transcript, đồng bộ thời gian, seek theo câu và dùng cùng trình phát luyện nghe; chuyển lại YouTube không tạo bài mới. Không tải YouTube, không proxy URL tùy ý, không lưu media vào hệ thống, không gọi dịch vụ tính phí. Chỉ mở nguồn NASA sau thao tác người học; nếu lỗi, có thông báo và vẫn học phụ đề/chuyển lại YouTube.
- MP4 gốc trả HTTP 206 nhưng 455 MB và không tải được metadata trong Chromium 90 giây. WebM chính thức trả HTTP 206, khoảng 31,4 MB; **Chromium thật** tải metadata 226,824 giây, lấy 82 cue live, chọn câu thứ ba phát đến 6,098 giây, không dùng fixture cho NASA; mô phỏng YouTube bị chặn, kiểm tra chuyển ngược và bố cục mobile 390px/dark/reduced motion. Chỉ thêm cho video có nguồn đối ứng này; hai video NASA khác có credit nhạc bên thứ ba, không mở rộng nguồn media. Chưa kiểm chứng Safari/Firefox, phát YouTube live, luyện nghe live NASA hoặc các link khác.
- **107/107 test Node**, lint, Next typegen, typecheck, build, diff check và [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50305623847) đạt. Hồi quy video không phụ đề (fixture API) trên 390px/dark và 1280px/light, tệp WAV giọng tổng hợp gốc thực sự phát đoạn nghe có giới hạn, lưu kết quả, hủy và IFrame fixture đều đạt. Không thay môi trường, model dịch hoặc công bố cặp ngôn ngữ mới.

## Dịch theo cấu trúc Anh–Việt hẹp cho phụ đề chuyên ngành (2026-12-18)

- Thêm bộ quy tắc gốc ghép chủ ngữ/động từ/tân ngữ, cả phủ định, một số câu giờ đính chính và khối lượng. Chỉ dịch hết câu khai báo có cấu trúc và thuật ngữ xác định, kiểm tra dữ kiện như trước; từ lạ, mảnh câu, câu hỏi, bổ ngữ khác hoặc cặp ngôn ngữ khác không đoán. Trong chế độ song ngữ, gợi ý cấu trúc có ngay không cần model, nhãn “chưa xác minh”. Các đoạn ngoài phạm vi tiếp tục dùng model cục bộ sau đồng ý tải, giữ lựa chọn M2M100. Bản dịch đã lưu chính xác theo câu/mốc/cặp được ưu tiên; Học câu cho chọn gợi ý cấu trúc, chỉnh và lưu nguồn riêng, không đưa câu ghép vào một mốc.
- [Đối chiếu thực tế](reports/STRUCTURED-TRANSLATION-BENCHMARK.md) với OptimaMT q8 thật: 15 mẫu thiết kế đúng phạm vi (8 hồi quy + 7 tổ hợp mới) khớp bản tham chiếu biên soạn, 3 mẫu ngoài phạm vi không dịch theo quy tắc. Sửa nghĩa firewall/sensor/router, giữ 2,5 kg, 12:05/12:50, 1,5 gam muối và các biến thể 3,75 kg, 09:20/09:40, 3,25 gam đường. Đây là mẫu có chủ đích, không phải tỷ lệ chính xác tổng quát; river bank vẫn sai qua model. Không đổi model/không công bố cặp mới.
- **107/107 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium và benchmark](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50295617173) dùng SRT fixture mới (7 câu có quy tắc, 2 từ chối), hiển thị không tải model, lưu nguồn/quay lại/ưu tiên chỉnh sửa, cặp French không trộn, bàn phím, 390px/dark và 1280px/light, reduced motion, không POST. Batch 10 câu hồi quy có 8 gợi ý cấu trúc ngay, 2 câu còn lại chạy OptimaMT thật; lưu/chỉnh/ôn tập được kiểm tra. Nguồn NASA live 82/41/42 đoạn tải và cache đúng; không kiểm chứng phát YouTube live hoặc mọi URL, không dùng API trả phí.

## Dịch toàn bộ transcript và dùng bản dịch đã sửa ngay trong phụ đề (2026-12-18)

- Bấm Dịch toàn bộ ngay trong bài có phụ đề, xin đồng ý tải gói Anh→Việt hiện có nếu chưa sẵn sàng; dịch lần lượt từng đoạn, hiển thị số có bản dịch/chưa dịch/cần chỉnh. Tạm dừng và tiếp tục, không xếp hàng mọi đoạn, đang dịch có thể hoàn tất đoạn hiện tại. Câu bị chặn dữ kiện giữ nguồn, không làm ngừng các câu khác. Bản có nghĩa đã lưu từ đúng bài, đúng ID đoạn, đúng câu và cặp ngôn ngữ được ưu tiên trên video và transcript; không gắn bản dịch câu ghép vào một mốc thời gian. Bản tự nhập và mô hình có nhãn chưa xác minh, số liệu không khớp vẫn bị chặn; không tự dịch cặp chưa có model. Tệp thay thế không hợp lệ giữ nguyên bài.
- **104/104 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50285789034) dùng SRT 10 đoạn fixture với OptimaMT thật: đồng ý/từ chối tải, pause/resume, lỗi dữ kiện, sửa câu sai, reload, cặp ngôn ngữ khác, bàn phím 390px/dark, 1280px/light, reduced motion, không POST ra ngoài. Regression sổ tay/ôn tập đạt. Nguồn nhà xuất bản NASA live tải 82/41/42 đoạn và mở lại cache; không xác minh phát YouTube live hoặc mọi URL.
- [Bảng đối chiếu mới](reports/CAPTION-BATCH-BENCHMARK.md): 7/10 có gợi ý (không phải 7/10 đúng), 3/10 bị chặn; kính thiên văn/lịch tàu dùng sửa lỗi sẵn có, phủ định cửa tàu đúng, firewall/sensor/router/river bank còn sai. [Thử OptimaMT và M2M100 thật trên CPU](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50286268186) với các câu mới: M2M100 dịch máy bơm 12:05/12:50 tốt, giữ 1,5 gam muối nhưng chưa tự nhiên, sensor vẫn sai. Không thay model mặc định, chỉ giữ lựa chọn đối chiếu đã có, không thêm cặp đã kiểm chứng. Bản dịch thành công và chỉnh sửa lưu lại; lỗi suy luận bị chặn là trạng thái phiên, có thể gặp lại khi tải trang. Chưa đo video dài/thiết bị yếu; không gọi API trả phí hay tăng chi phí.

## Luyện nói nhại theo câu, ghi âm trên thiết bị (2026-12-18)

- Tab Luyện nói ngay trong bài: chọn đoạn ngắn, nghe mẫu gốc khi trình phát sẵn sàng, ghi âm tối đa 30 giây bằng micro sau thao tác chủ động, nghe bản ghi và lưu tự đánh giá. Bài chỉ văn bản có thể tự đọc; không giả lập âm thanh mẫu. Có trạng thái chờ quyền, từ chối, không hỗ trợ, hủy và thử lại. Dừng/release micro khi kết thúc, hủy, rời tab hoặc ẩn trang trong lúc ghi.
- Bản ghi chỉ là Blob tạm trong phiên, không upload hoặc lưu âm thanh vào kho. Tự đánh giá lưu vào kho luyện tập và export hiện có, không có isCorrect hay điểm phát âm giả. Tùy chọn nhận dạng Whisper trên thiết bị dùng gói sẵn có (xin đồng ý trước tải khoảng 45 MiB nếu chưa sẵn sàng); văn bản nhận dạng không lưu trừ khi người học chọn.
- **101/101 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50276226800) dùng thiết bị mic fixture từ WAV giọng tổng hợp gốc, ghi/phát Blob thật, kiểm tra từ chối quyền/thử lại, đồng ý/từ chối tải model, release tracks, tự đánh giá không điểm, bỏ audio sau reload, không POST ra ngoài, bàn phím, 390px/dark, 1280px/light, reduced motion. Không phải mic người dùng thật, chưa xác minh Safari/Firefox.
- **Nhận dạng chưa đạt chất lượng:** Whisper thực sự chạy trên bản ghi fixture nhưng câu gốc “The telescope uses a mirror.” cho ra “I'll tell you what you think.”. Chỉ là công cụ đối chiếu tùy chọn có cảnh báo, tuyệt đối không dùng làm điểm phát âm; chưa xác minh độ chính xác ASR/ngôn ngữ nói. Regression nghe và dịch OptimaMT chạy thật trên mẫu: kính thiên văn và lịch tàu giữ bản đúng, firewall vẫn sai trước khi người học sửa, số đo cần sửa tay. Không thay model/công bố cặp dịch mới, không xác nhận YouTube live hoặc tăng chi phí.

## Luyện nghe chép chính tả ngay trong bài (2026-12-18)

- Thêm tab Luyện nghe cho đoạn phụ đề có mốc thời gian thật (0,5–30 giây). Tạm ẩn transcript/phụ đề LinguaFlow và công cụ câu, giữ nguyên thiết lập phụ đề. Phát đoạn bằng trình phát hiện có, tự dừng ở cuối đoạn; thông báo kết nối, phát, gián đoạn/hết thời gian, hoàn tất. Phụ đề CC của video nhúng có thể cần tắt thủ công. Bài chỉ có văn bản không được ghi điểm nghe.
- Nhập lời nghe được, kiểm tra sau khi đồng hồ trình phát hoàn tất đoạn; xem đáp án không ghi điểm, luyện lại hoặc chuyển đoạn. So khớp lời thoại bỏ qua hoa/thường và dấu câu thông thường, giữ từ, phủ định, giá trị số, dấu âm, dấu giờ/thập phân, ký hiệu đơn vị. Lưu câu gốc, câu nhập, ID đoạn/bài, ngôn ngữ nguồn và kết quả thật vào kho luyện tập cục bộ hiện có, có thể xuất dữ liệu. Không dùng phép so khớp này để tuyên bố điểm thành thạo nghe hoặc phát âm.
- **98/98 test Node**, lint, Next typegen, typecheck, build, diff check đạt. [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50267786807) phát WAV giọng nói tổng hợp gốc trong phần tử media thật (không giả lập đồng hồ), kiểm tra dừng đúng đoạn, ẩn lời thoại, đúng/sai phủ định, xem đáp án không điểm, reload, dừng khi đổi tab, bàn phím, 390px/dark, 1280px/light, reduced motion. Fixture chỉ phụ đề chặn luyện nghe và ghi điểm. YouTube dùng fixture callback IFrame API để thử kết nối, tua/phát/dừng và regression trình phát, không khẳng định playback YouTube live. Regression ngữ pháp và OptimaMT thật trên SRT mẫu đạt; kính thiên văn/lịch tàu giữ bản đúng đã đối chiếu, firewall còn sai và khối lượng vẫn cần sửa tay. Không thay mô hình, không xác nhận thêm cặp dịch, không dùng API trả phí hoặc tăng chi phí.

## Học và luyện ngữ pháp từ chính câu phụ đề (2026-12-18)

- Chín quy tắc bề mặt tiếng Anh do LinguaFlow biên soạn có trích dấu hiệu thật từ câu, giải thích tiếng Việt hoặc tiếng Anh và ví dụ song ngữ gốc, gồm hiện tại đơn (gợi ý), phủ định, đính chính số liệu, một số cấu trúc hoàn thành/tiếp diễn/điều kiện/bị động và look forward to. Không tự suy đoán mẫu chưa nhận diện hoặc áp dụng cho nguồn không phải tiếng Anh; ngôn ngữ giải thích khác dùng tiếng Anh có thông báo. Công cụ cấu trúc không còn tự lấy hai từ đầu làm chủ ngữ hay giả định đã xác định tân ngữ/mệnh đề.
- Chọn phân tích đoạn gốc hoặc câu ghép đủ ngữ cảnh, bấm luyện mẫu ngay trong bài, nhận giải thích khi trả lời sai/đúng. Lưu câu, câu hỏi, đáp án thực tế, bài học và ngôn ngữ giải thích cục bộ; phục hồi bản ghi đang chờ mirror IndexedDB khi chuyển trang. Đây là bằng chứng luyện ngữ pháp, chưa phải điểm CEFR hoặc làm chủ chủ đề.
- **96/96 test Node**, lint, Next typegen, typecheck, build, diff check đạt; [Chromium](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50257699972) trên SRT fixture kiểm tra ngữ pháp, ví dụ, câu ghép giờ 7:15/7:50, quiz sai/đúng, lưu và reload, trạng thái chưa nhận diện, bàn phím, 390px/dark và 1280px/light, reduced motion, không tải model trong luồng ngữ pháp. Regression bản dịch với OptimaMT thật trên fixture: kính thiên văn/lịch tàu giữ kết quả đúng đã đối chiếu; firewall vẫn sai (`Các rào chắn đường giao thông.` so với `Tường lửa ngăn chặn lưu lượng mạng trái phép.`), khối lượng vẫn phải sửa tay; lưu và ôn đúng bản tham chiếu. Không thay mô hình, không xác nhận thêm cặp ngôn ngữ hay video YouTube live, không dùng dịch vụ trả phí.

## Học, lưu và ôn từ/cụm từ theo câu phụ đề (2026-12-18)

- Bấm từ hoặc chọn cụm từ liền kề tối đa 3 từ trong đúng câu; xem nghĩa, sửa và lưu tại bài học. Giữ câu gốc, ID bài/đoạn, ngôn ngữ nguồn/đích; từ giống nhau ở ngữ cảnh/cặp khác lưu riêng. Ghi nhãn nguồn nghĩa mô hình/người học/bảng thuật ngữ. Bảng thuật ngữ Anh→Việt nhỏ do LinguaFlow biên soạn (24 mục, phân biệt bank theo ngữ cảnh rõ) không cần tải mô hình; từ ngoài bảng vẫn cho phép mô hình cục bộ theo xác nhận hoặc tự nhập. Không tuyên bố từ điển đa ngôn ngữ toàn diện.
- Công cụ từ vựng cũ lưu thông báo rule engine thay cho nghĩa thực; nay mở luồng dịch và chỉnh nghĩa. Bản ghi cũ giữ nguyên ID/lịch sử, có thể sửa trong sổ tay, chưa có nghĩa thì không đưa vào ôn tập/thống kê. Sổ tay hiển thị nghĩa và chỉnh sửa trên mobile, thẻ ôn có câu ngữ cảnh. Phục hồi bản sửa từ vựng đang chờ ghi IndexedDB khi chuyển trang.
- [14 mẫu đối chiếu thực tế](reports/WORD-TRANSLATION-BENCHMARK.md): 6/9 từ/cụm từ bị chặn (lặp/dài/rỗng), 3/9 còn lại sai nghĩa; bảng thuật ngữ gốc cải thiện các mục có phạm vi, không phải đầu ra mô hình. Câu kính thiên văn, giờ tàu, phủ định, khối lượng và firewall đã đối chiếu; không đổi dịch tự động.
- **93/93 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50250060581) dùng SRT fixture, suy luận OptimaMT thật cho từ ngoài bảng, từ chối tải và bảng thuật ngữ không tải model, chọn cụm từ, hai nghĩa bank, lưu/mở lại/chỉnh, loại rồi phục hồi placeholder, mobile/dark và desktop/light, reduced motion, bàn phím. Có regression luồng lưu và ôn câu. Không gọi API trả phí hay kiểm chứng nguồn YouTube mới.

## Dịch đối chiếu bằng mô hình cục bộ tùy chọn (2026-12-18)

- Giữ nguyên OptimaMT nhẹ cho phụ đề tự động. Trong Học từng câu, người học chủ động thử M2M100 q8 cho đoạn đang chọn hoặc câu ghép, chỉ Anh→Việt. Lần đầu xác nhận tải khoảng 619 MiB, cảnh báo dùng nhiều RAM và có thể sai; từ chối vẫn học bình thường. Hai gợi ý riêng biệt, kiểm tra dữ kiện như cũ, cache theo mô hình/phiên bản. Có nút đưa gợi ý M2M100 vào bản dịch có thể chỉnh sửa trước khi lưu và ôn tập. Giải phóng phiên WASM lớn sau suy luận. Settings hiển thị trạng thái hai gói và cho phép xóa các gói/cache bằng xác nhận, giữ dữ liệu học đã lưu.
- [So sánh 12 mẫu thực tế](reports/MULTILINGUAL-TRANSLATION-BENCHMARK.md): M2M100 cải thiện hai mẫu firewall, giữ số đo khối lượng, nhưng sai kính thiên văn, router, bờ sông; mất dấu âm ở nhiệt độ (bị chặn). Cả hai vẫn là gợi ý chưa xác minh, không tự động chọn mô hình/cặp mới. Đối chiếu mô hình nguyên bản và bản tham chiếu được ghi trong báo cáo.
- **89/89 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50240887887) dùng SRT fixture, chạy hai mô hình thật trên thiết bị: từ chối tải (không tải model), đối chiếu, chặn số sai, chọn và lưu gợi ý, tải lại cache, ôn và xóa gói vẫn giữ bản dịch đã lưu; mobile/dark, desktop/light, reduced motion, thao tác bàn phím. Có regression luồng lưu bản dịch trước. Không gọi API trả phí hoặc kiểm tra thêm nguồn YouTube.

## Lưu, chỉnh sửa và ôn bản dịch thực tế (2026-12-18)

- Học từng câu cho phép lưu bản dịch mô hình hoặc tự chỉnh ngay tại bài học, kể cả khi kiểm tra số liệu chặn kết quả. Có lựa chọn lưu mảnh gốc hoặc câu đầy đủ; bản dịch đã lưu được ưu tiên khi mở lại và phân biệt theo bài học/cặp ngôn ngữ/câu. Sổ tay có thể chỉnh trực tiếp, giữ lịch sử ôn tập; phục hồi bản chỉnh đang chờ ghi IndexedDB khi chuyển trang ngay. Ôn tập và thống kê bỏ qua câu chưa có nghĩa thật, kể cả thông báo cũ dạng placeholder.
- Gợi ý mô hình được ghi rõ **chưa xác minh**; bản dịch do người học nhập có nhãn riêng. [Đối chiếu hai cách giải mã trên 10 mẫu](reports/DECODING-TRANSLATION-BENCHMARK.md): 3/8 câu đầy đủ đạt nghĩa tham chiếu nhờ các sửa lỗi hiện có; 2 mẫu số liệu bị chặn; cả 3 mẫu an ninh mạng vẫn sai nghĩa. Hai mảnh câu vẫn sai dù giảm lặp. Không đổi mô hình/decoder sản xuất, không tuyên bố chất lượng dịch chung hoặc thêm cặp ngôn ngữ.
- **88/88 test Node**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50233188811) dùng SRT fixture và suy luận OptimaMT thật: lưu bản dịch kính thiên văn, lịch tàu câu ghép, sửa firewall/khối lượng, tải lại, chỉnh sổ tay, ôn đúng nghĩa và loại câu trống; 390px/dark, 1280px/light, reduced motion, thao tác bàn phím. Không gọi API trả phí hoặc kiểm chứng thêm nguồn YouTube.

## Dịch theo câu đầy đủ khi phụ đề bị ngắt (2026-12-17)

- Trong Học từng câu, các đoạn tiếng Anh liền nhau được gợi ý ghép thành một câu đầy đủ nếu có dấu câu và mốc thời gian rõ ràng (tối đa 3 đoạn, không chồng lấn, không qua khoảng nghỉ dài hoặc dấu hiệu đổi người nói). Nút Dịch câu đầy đủ sử dụng gói dịch cục bộ hiện có; vẫn giữ nguyên phụ đề, thời gian, câu đã chọn và dữ liệu lưu. Không áp dụng ngầm cho ngôn ngữ khác.
- [Đối chiếu thực tế 7 mẫu](reports/CONTEXT-TRANSLATION-BENCHMARK.md): dịch riêng từng mảnh có lỗi lặp từ và sai giờ. Ghép cả câu + quy tắc sửa hiện có cho đúng kính thiên văn, lịch tàu 7:15/7:50 và câu phủ định mới; mẫu khối lượng/nhiệt độ vẫn bị chặn vì sai số liệu. Mẫu firewall dịch sai thuật ngữ dù qua kiểm tra dữ kiện, river bank còn sai sắc thái động từ. Không đánh giá hoàn thành chất lượng dịch.
- **87/87 test Node đạt**, lint, Next typegen, typecheck, build, diff check đạt. [Chromium](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50224926047) dùng fixture SRT có mốc thời gian nhưng chạy mô hình OptimaMT thật ngay trình duyệt: dịch ba câu trên, chọn cả hai mảnh, bàn phím, vẫn giữ phụ đề gốc, không gợi ý ghép câu độc lập, tải lại dùng cache; 390px/dark và 1280px/light, reduced motion. Không sử dụng API trả phí, không tuyên bố đã kiểm chứng thêm cặp ngôn ngữ hoặc nguồn YouTube.

## Chọn video từ playlist và mở bài học (2026-12-17)

- Dán playlist rồi chọn video bằng danh sách có thể dùng bàn phím, không cần phát trước. Chỉ nhận ID hợp lệ từ IFrame API và giữ đúng vị trí gốc; không tự tạo tiêu đề. Lựa chọn thủ công không bị thay đổi khi trình phát chuyển video. Khi sửa URL, picker cũ đóng ngay; khi lỗi, có nút thử lại và hướng dẫn mở YouTube nếu không đọc được danh sách. Những ID hợp lệ đã đọc vẫn có thể dùng sau lỗi kết nối. Chọn video khác sẽ xóa đề xuất gắn phụ đề của video trước.
- **85/85 test Node đạt**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium bản ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50217104856) dùng fixture IFrame API cho danh sách phát, kiểm tra loading, lỗi, retry bằng bàn phím, callback cũ, bỏ ID sai, chọn đúng video, trạng thái dự phòng, đổi URL, kích thước 390/1280px với dark/light và reduced motion. Khi chọn video NASA, tải **live** 82 đoạn phụ đề tiếng Anh từ nhà xuất bản, kiểm tra ID video trong bài, lưu và mở lại không gọi API. Regression trình phát lần trước cũng đạt. Sau khi Vercel báo thành công, Chrome trên production đọc **121/121 ID video thật** của playlist Security+ của Professor Messer `PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv`; chọn video 64 (`WlOslEy3ztg`) hiển thị đúng nút tạo bài từ video 64/121. Không bấm tạo bài cho playlist này để tránh sử dụng lượt API phụ đề. Chưa kiểm chứng phụ đề thật của playlist đó, mọi playlist khác hoặc phát audio/video thật; chưa mở rộng phạm vi dịch. Không gọi provider tính phí.

## Khôi phục kết nối trình phát YouTube tại chỗ (2026-12-17)

- Bài học thông báo đang kết nối, đã kết nối điều khiển hoặc không thể điều khiển video. Nút nghe lại chỉ khả dụng khi trình phát sẵn sàng; chọn câu và học phụ đề vẫn hoạt động khi kết nối lỗi. Không xếp hàng thao tác tua khi chưa sẵn sàng. Có nút kết nối lại mà không rời bài, giữ câu đang chọn và bỏ qua callback từ kết nối cũ; link YouTube tùy chọn mở đúng thời điểm trong tab mới.
- 84 test Node, lint, Next typegen, typecheck, build và diff check đạt. [Chromium bản ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50209663822) kiểm tra bằng fixture IFrame API: loading, thao tác tua/phát, đồng bộ câu theo đồng hồ, lỗi sau khi kết nối, học câu khi lỗi, retry bằng bàn phím, callback cũ và mở lại bài đã lưu; 390px/dark, 1280px/light và reduced motion. Cùng lượt chạy thử nguồn phụ đề NASA **live** 82/41/42 đoạn. Chưa chứng minh video/audio YouTube phát thật, chưa mở rộng hỗ trợ tự động mọi URL hay cặp ngôn ngữ. Không bật dịch vụ tính phí.

## Phục hồi nguồn phụ đề chính thức NASA (2026-12-17)

- [NASA SVS chuyển website ngày 16/12/2026](https://science.nasa.gov/sciact-team/scientific-visualization-studio/); endpoint production cũ trả HTTP 502 ở cả hai lần chạy [smoke check](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50192952570). Đối chiếu từng trang chính thức mới và cập nhật link VTT/SRT trực tiếp trên `assets.science.nasa.gov` của đúng 3 video, giữ nguồn và ghi công NASA Goddard.
- Bộ tải dùng VTT trước, nếu lỗi/không có cue hợp lệ thì dùng SRT được nhà xuất bản liệt kê cho đúng video. Không đi theo redirect, không nhận URL do người dùng cung cấp, không gọi API phụ đề bên thứ ba trong luồng này. Mỗi lần thử có timeout, giới hạn dữ liệu/kiểm tra định dạng; nếu cả hai lỗi vẫn trả lỗi 502 rõ ràng.
- **84/84 test Node đạt**, lint, Next typegen, typecheck, build và diff check đạt. [Chromium bản build ứng viên, nguồn live](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50201046392) dán link cả ba video, tải lần lượt 82/41/42 đoạn phụ đề tiếng Anh thật, mở bài với player đúng ID, lưu và tải lại, dán lại không gọi API. Kiểm tra 390px và 1280px; không dùng fixture cho nguồn NASA. Chưa kiểm chứng phát video YouTube thật trong bài hay toàn bộ UI/cặp ngôn ngữ; không đồng nghĩa với hỗ trợ tự động mọi video YouTube. Không bật API mới hoặc chi phí.

## Khôi phục bài học YouTube bằng phụ đề có sẵn (2026-12-17)

- Khi tìm phụ đề tự động thất bại, giao diện cho phép gắn tệp SRT/VTT hợp lệ trực tiếp vào **video đã chọn**, kể cả video chọn từ playlist. Hiển thị rõ mã/link video và ngôn ngữ do người học chọn; chỉ tạo bài khi đọc được mốc thời gian. Tệp không được gửi lên máy chủ.
- Bài học giữ URL YouTube chuẩn hóa, nguồn phụ đề từ tệp và tổng quan từ câu thật. Lưu vào bộ nhớ trình duyệt; dán lại cùng video/cặp ngôn ngữ sẽ mở bài đã lưu. Lỗi tệp giữ nguyên màn hình để thử lại, không tạo bài trống. Nút chọn tệp trên máy cũng nhận âm thanh; không thay đổi điều kiện chuyển giọng nói từ YouTube hay bật dịch vụ trả phí.
- Kiểm tra giới hạn mã video 11 ký tự thống nhất với API; giới hạn nhập phụ đề 2 MB, 10.000 đoạn. 80/80 kiểm thử Node, lint, Next typegen, typecheck, build và diff check đạt. [Chromium trên bản build ứng viên](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50192578472) xác nhận luồng lỗi giả lập (không gọi dịch vụ phụ đề), tệp lỗi/thử lại, video nhúng đúng ID, lưu/mở lại sau tải trang, dán lại không gửi yêu cầu API mới, focus bàn phím và bố cục 390/1280 px với color preference dark/light, reduced motion. Không khẳng định đã phát YouTube thật, đã kiểm tra toàn bộ giao diện hay đã tự tải được mọi video; đây là luồng dự phòng dùng tệp hợp lệ do người học cung cấp.

## Khôi phục giờ bị dịch sai hoặc cắt mất (2026-12-17)

- Thay quy tắc riêng cho lịch tàu bằng quy tắc hẹp cho câu kết thúc `at HH:MM, not [at] HH:MM`: chỉ khôi phục giờ bị loại khi bản dịch giữ đúng giờ ở mệnh đề đầu và có phần đính chính rõ ràng. Kiểm tra lại toàn bộ dữ kiện sau sửa; áp dụng cả trước kiểm tra cache IndexedDB. Không mở rộng sang AM/PM hoặc câu thiếu phủ định.
- OptimaMT q8 thực tế: `The bus leaves at 8:10, not 8:30.` → `Xe buýt rời bến lúc 8:10, không phải 8:` → bản tham chiếu/đầu ra sau sửa `Xe buýt rời bến lúc 8:10, không phải 8:30.`. Mẫu họp 9:20/9:40 đã đúng và không bị sửa.
- Thử chuẩn hóa giờ, tách vế và diễn đạt lại số đo; các biến thể khối lượng vẫn sai nghĩa hoặc mất số với parcel/bag/salt, nên không áp dụng rộng. Giữ cảnh báo khi bộ kiểm tra dữ kiện phát hiện lỗi. Câu phủ định về cửa tàu đúng; mẫu river bank đúng nghĩa bờ sông nhưng watched dịch chưa tự nhiên. Chưa coi kiểm tra dữ kiện là kiểm tra đầy đủ ngữ nghĩa.
- Bằng chứng: [Chromium trên bản trước](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50144213212) xác nhận kính thiên văn, lịch tàu, luồng học và fixture nhập phụ đề/media tại chỗ; [đối chiếu biến thể thực tế](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50144529689). Chạy toàn bộ `npm test` trên bản sửa: 77/77 đạt (13 ca gói ngôn ngữ). Chỉ kiểm chứng Anh–Việt trong phạm vi mẫu, không tuyên bố các cặp khác đã được xác minh. Không thêm API hay dịch vụ tính phí.

## Sửa lỗi lịch tàu đã tái hiện (2026-12-16)

- Đối chiếu câu gốc và đầu ra OptimaMT đã ghi nhận để thay `1 giờ 50` bằng `7:50` trong đúng câu lịch tàu mẫu. Các đầu ra khác tiếp tục qua kiểm tra giờ. Mười kiểm thử gói ngôn ngữ đạt. Kịch bản Chromium cũ cần đổi kỳ vọng từ cảnh báo sang bản dịch đúng cho mẫu này.

## Giữ phủ định với tỷ lệ phần trăm (2026-12-16)

- Kiểm tra câu đính chính dạng `5%, not 10%`. Câu dịch phải giữ nghĩa phủ định với 10% mới được hiển thị. Chín kiểm thử gói ngôn ngữ đạt.

## Phân biệt phần trăm và điểm phần trăm (2026-12-16)

- Bộ kiểm tra Anh–Việt giữ đúng đơn vị khi tỷ lệ thay đổi từ 10% lên 15% (5 điểm phần trăm). Tám kiểm thử gói ngôn ngữ đạt.

## Giữ tỷ lệ phần trăm trong phụ đề Anh–Việt (2026-12-16)

- Kiểm tra giá trị và đơn vị phần trăm trước khi hiển thị phụ đề tự động. Chấp nhận `5%` và `5 phần trăm`, cảnh báo khi mất đơn vị, thay đổi giá trị hoặc đảo thứ tự. Bảy kiểm thử trong bộ gói ngôn ngữ đạt.

## Kiểm thử hồi quy phụ đề Anh–Việt (2026-12-16)

- `npm test` bao gồm các đầu ra đã ghi nhận cho kính thiên văn, lịch tàu, số đo phủ định và câu có ngữ cảnh. Sáu kiểm thử trong `tests/language-packs.test.ts` đạt khi chạy độc lập bằng Node.

## Chấp nhận câu đính chính có động từ (2026-12-16)

- Bộ kiểm tra giờ Anh–Việt chấp nhận câu như `chứ không khởi hành lúc 7:50`. Vẫn phát hiện sai giờ hoặc mất phủ định. Bảy ca trực tiếp đạt, gồm lịch tàu, kính thiên văn, số thập phân và câu phủ định.

## Kiểm tra giờ trưa và giờ đêm (2026-12-16)

- Phụ đề Anh–Việt chấp nhận cách ghi 24 giờ cho 12 giờ trưa và cách diễn đạt như `12 giờ 15 đêm` cho `12:15 AM`. Chín ca trực tiếp đạt, gồm giờ đêm, giờ trưa, sai buổi và lỗi 7:15/7:50.

## Giữ nghĩa đính chính giờ trong phụ đề Anh–Việt (2026-12-16)

- Kiểm tra các cấu trúc giờ `and not at`, `but not at` và `rather than at` ngay cả khi không có dấu phẩy. Nếu bản dịch giữ giờ nhưng biến giờ bị loại thành một lựa chọn, bài học giữ câu gốc và báo lỗi. Sáu ca kiểm tra trực tiếp đạt, gồm tình huống có hai chuyến tàu thật.

## Sửa một lỗi ngữ nghĩa trong phụ đề Anh–Việt (2026-12-16)

- Khi cả câu gốc `The telescope uses a mirror.` và lỗi `Kính thiên văn trong gương.` trùng với mẫu đã đối chiếu, dùng bản tham chiếu `Kính thiên văn sử dụng một tấm gương.`. Áp dụng cả cho bản dịch từng lưu trên máy. Năm ca kiểm tra trực tiếp đạt, gồm câu phủ định, hai giờ tàu và bản dịch có sẵn đúng nghĩa. Quy tắc chỉ bao phủ cặp câu đã tái hiện.

## Kiểm tra số liệu trong phụ đề Anh–Việt (2026-12-16)

- Khi câu tiếng Anh đính chính một số thập phân bằng cấu trúc như `2.5 kilograms, not 25`, chỉ hiển thị bản dịch tự động nếu giữ số thập phân, đơn vị khối lượng và số bị phủ định. Nếu kiểm tra thất bại, giao diện giữ câu gốc và báo nguyên nhân. Quy tắc kiểm tra cả số nguyên, số thập phân và dấu âm sau phần đính chính. Bảy ca hồi quy bổ sung kiểm tra dấu âm, định dạng thập phân tiếng Việt và tình huống mất phủ định.
- Bảy ca kiểm tra trực tiếp bao gồm câu đúng, mất phủ định, đổi 25 thành 250 và đầu ra OptimaMT tái hiện lỗi. Mô hình vẫn có lỗi ngữ nghĩa với câu kính thiên văn.

## CTO blueprint integration pass (2026-12-10)

- Content contracts now support objective-linked exercises, accepted answers, required activities, difficulty, course/unit references, prerequisites, and richer mastery evidence.
- \`dual-mastery.ts\` now reports \`Not assessed\` as an undefined score when no valid answer exists, deduplicates responses, ignores unknown exercise IDs, links evidence only to referenced objectives, reports completion/evidence coverage/confidence, and marks subject mastery not applicable when no subject objectives exist.
- Catalog exercises are linked to the lesson's language or subject objective and General English excludes subject exercises.
- Added catalog validation for duplicate IDs, broken course/unit relationships, invalid levels, missing objectives, invalid exercise references, missing explanations, and invalid answers.
- Lesson attempt lifecycle and local preview are implemented; unified IndexedDB authority, legacy migration, full Teacher planning, and premium UI/UX remain partial and are not marked complete.

## Milestone status

| Phase | Status | Evidence / boundary |
|---|---|---|
| 1 Foundation | Implemented locally | Types, JSON Schema, Content Passport, Copyright Guard, Dual Mastery prototype, open-source/security docs, and tests exist. |
| 2 Academy | Implemented locally / previewable | `/academy`, `/preview`, course and lesson routes, 57 draft lessons, language/subject exercise groups, separate answer-derived scores, local progress. Founder Preview bypasses publication visibility without changing review status. Lesson links now resolve through catalog relationships rather than subject heuristics. |
| 3 Learning paths | Foundation implemented | `/teacher` creates a deterministic local weekly plan and `/daily` exposes real draft lessons; review/streak integration still needs a dedicated product pass. |
| 4 Trusted content | Implemented locally | Registry and publication gate require review, source, rights, attribution, and approval; `/content-review` records local maintainer decisions and blocks unsafe approval. |
| 5 Daily Knowledge | Editorial foundation implemented | `/daily` is explicit about draft status; source intake, structured rights, date consistency, level content, grammar/context/Why Does It Matter, bilingual quiz and reviewer publication validation prevent incomplete news from appearing as published. Source curation and published feed remain incomplete. |
| 6 Personal Teacher | Evidence-based local prototype | Local profile, stratified A0-C2 grammar/vocabulary/reading bank, guided listening/writing/speaking prompts, observed evidence, confidence and conservative suggested level; no CEFR certification claim. |
| 7 Integration/release | Partial | Progress repository, consent-aware sync preview, reports, static guidance, and a production-only same-origin PWA shell cache exist; cloud sync and full offline lesson/media coverage remain unverified. |

## Curriculum and UI/UX update

- The catalog now contains **57 original draft records**, all `pending_review`; **38 are curated** in the independent lesson-content registry. General English A0, A1, A2, Technology/Cybersecurity, Business, and Science each have five curated lessons, with eight additional B1–C2 General English lessons. Each curated record has eight vocabulary entries and eight unique, lesson-specific exercises. This is not a human approval claim.

- General English A0–C2: **represented by level-specific draft records**; A0, A1, and A2 each have five records, while B1–C2 are available as advanced drafts.
- Professional English, World Knowledge, and Daily News: **system metadata and review-gated surfaces implemented**; only the existing specialist courses are currently available.
- Specialist areas: **15 explicit Coming Soon labels**; no empty placeholder course is linked as available.
- Personal Teacher: **level, occupation, interests, goal, subject, daily minutes, and optional diagnostic answers** are locally persisted and used for transparent filtering; the diagnostic reports observed evidence, confidence, weak skills and a suggested level only when enough scored evidence exists. Untested learners are not assigned A0.
- Maintainer review: **separate pre-review validation, explicit human decision, publication validation, reviewer notes, reject/withdraw decisions, transition checks, and approval blocking** are implemented without publishing unverified content. A local reviewer label is not an authorization claim.
- Design system: **documented and extended** with system cards, CEFR chips, editorial empty state, and reduced-motion rules.
- Browser UI evidence: public Academy rendered only the published empty state; Founder Preview showed 57 draft lessons with explicit `?preview=1` links; a curated A0 lesson rendered Vietnamese explanation, eight vocabulary entries, grammar, structure, pronunciation, application, and eight custom exercises. Direct draft access without the preview query rendered an unavailable state. Full cross-route screenshot capture remains pending.

## Verification record

The final command results are recorded in [reports/TEST-REPORT.md](./reports/TEST-REPORT.md). Browser verification is limited to the routes and viewport states actually exercised in the current session; no live YouTube claim is made without evidence.

## Audit remediation boundary

P0 cache and review workflow remediation is implemented and covered by tests. P1 diagnostic and Daily News editorial foundations are implemented locally but remain bounded prototypes. The detailed requirement matrix is in [reports/REQUIREMENT-TRACEABILITY.md](./reports/REQUIREMENT-TRACEABILITY.md). No milestone is marked complete where browser, rights, or human-review evidence is missing.

## Next safe implementation task

The service worker shows a dedicated connection notice with a retry link for supported routes and can reuse public static assets. The worker-level test simulates a disconnection and recovery. Production Chrome verification remains pending.

The public Daily News section now renders only records that pass the publication gate. The first historical bilingual draft uses U.S. Geological Survey event data and remains pending review. Continue editorial intake and enrichment while the human-review gate remains in place.

Daily intake reads the USGS magnitude 4.5+ event feed at 11:23 UTC. Each run stores an unpublished review queue as a GitHub Actions artifact for 14 days. Reviewers can download the queue, verify facts and rights, and move selected drafts into the catalog through the existing publication gate.

The Learning Library distinguishes adding subtitles to a video from opening a transcript-only lesson. Its local file pickers can be reached by keyboard, and empty or unreadable subtitles show an error before any lesson is created.

The beginner YouTube flow automatically prepares a lesson for catalog videos with publisher-supplied captions. The first catalog entry connects the NASA Goddard Moon video to its official English VTT. Unsupported videos show a clear message before creating an empty lesson.

Other public YouTube videos can use Supadata native captions after the owner adds `SUPADATA_API_KEY` as a server-side Production variable and redeploys. During the beta, use a free account with no billing enabled. Requests send only the normalized video URL, and the lookup loads existing captions without starting AI transcription jobs.

Selecting a YouTube transcript line now seeks the embedded player through the official IFrame API. The script loader adapts the BSD-3-Clause `gajus/youtube-player` loader, and its license is retained under `docs/licenses`.

YouTube playback now highlights transcript cues from the embedded player's clock, updates at player state transitions, and records the first playback in learning history. The clock is sampled only while video is playing, following the approach documented by `feross/yt-player`.

Reopening a YouTube video with the same translation language reuses its locally saved transcript across URL variants. A successful caption lookup can repair a previously empty lesson using its existing ID and preserve links to saved sentences.

The production video smoke check verifies the NASA transcript and detects whether general YouTube caption lookup is configured. The configuration probe never calls the caption provider or spends credits. A configured key still requires a real end-to-end video test.

The publisher catalog includes three NASA Goddard videos with official captions. Each video can be opened from Learn or by pasting its YouTube URL. Production checks verify all three transcripts.

Lesson preparation now waits for timed cues and builds a transcript overview before opening a new YouTube workspace. Audio generation is available behind `SUPADATA_API_KEY` and an operator-approved comma-separated `LINGUAFLOW_AI_AUDIO_VIDEO_IDS` allowlist. It uses provider mode `generate`, which consumes credits, and supports asynchronous jobs. Production audio generation remains disabled pending operator authorization and a live test.

Learn recognizes a playlist URL and lets the learner choose one video from the official YouTube player before requesting a lesson. Individual lessons now show the selected cue beneath the video with a direct translation action, and the subtitle display mode is available in the lesson workspace.

The study guide now builds contextual vocabulary and graded cloze exercises from real English transcript cues, including already-saved lessons. Lesson-wide generated explanations remain separate from the extractive guide.

The lesson workspace puts playback and the current subtitle first, with media controls folded away. Playback cues no longer replace the sentence selected in the tutor. The six sentence tools are labeled in Vietnamese, translation opens directly, and sentence practice uses cloze questions from actual words.

The playback and study cards now use a responsive studio layout tied to the existing theme tokens. Sentence actions appear first in the study pane with larger controls, direct saving, and folded language settings.

Sentence study and video exercises now switch within one lesson workspace while the player stays mounted. Practice cues seek the existing player in place, and the mobile study button moves focus to the sentence tools without navigating.

Playback subtitles support automatic English-to-Vietnamese translation after the learner enables it. The local model prioritizes the current cue, prepares one upcoming cue, and never stacks a queue of skipped cues. Existing translations remain visible and the original text remains readable while a translation is pending.

The inline video overview selects source excerpts across the transcript timeline, with optional Vietnamese translation and in-place playback. It is extractive and does not claim to generate a thematic explanation.

The overview also offers optional on-device T5 summarization of sampled transcript sections and Vietnamese translation. Generated notes retain an entry timestamp for review, and the source excerpts remain available. The model files download only after the learner confirms.

YouTube import checks for captions first, then attempts audio transcription only when captions are missing and the video is eligible under the existing server allowlist. The import page announces preparation stages and opens the lesson after timed speech is available.

If an audio job is still running, submitting the same video again in the same browser tab resumes the server job while its signed token is valid. An expired token falls back to the normal import flow.

The YouTube form shows a resume button for a pending job stored in the same tab, including after reload. The learner can resume without entering the URL again.

When speech is unavailable from a YouTube link, the import page offers the device file picker. The existing on-device speech recognition controls and progress messages are available in Vietnamese inside the local lesson.

Local speech recognition now checks for a usable WebGPU adapter and falls back to WebAssembly when GPU initialization fails. The installed pack reports the runtime that initialized successfully.

Local transcription now uses Web Audio's native resampling at Whisper's 16 kHz input rate before mixing channels to mono.

The learning library lets learners choose a new lesson's explanation language separately from the study language. Automatic subtitle translation availability is stated on the form.

Lesson cards display the saved study and explanation languages. Library search matches both languages as well as the title and video source.

Subtitle translation validates the sequence of clock times. If the model swaps two times, playback keeps the original subtitle and continues translating subsequent cues.

The clock check accepts Vietnamese single-digit minutes (for example, 7 giờ 5 phút for 7:05) while continuing to reject changed or swapped times.

English–Vietnamese automatic subtitle translation keeps the source cue visible when the model drops or changes a decimal value. The check accepts equivalent comma and period notation and continues processing subsequent cues.

The English–Vietnamese decimal check compares written minus signs, English “minus,” and Vietnamese “âm” so translated captions cannot silently lose the sign of a decimal.

The decimal check also recognizes values directly attached to common unit symbols, such as 2.5kg and 1.5km.

English–Vietnamese subtitle validation compares explicit a.m. and p.m. with Vietnamese day parts or unambiguous 24-hour times, keeping the source cue if the translation changes or drops the period.

Clock validation accepts equivalent Vietnamese day parts for unambiguous 24-hour source times, such as 19:15 and 7 giờ 15 phút tối, and recognizes English AM/PM attached directly to a time.

English–Vietnamese subtitle validation also detects changed or dropped gram and kilogram units attached to explicit decimal quantities.

English–Vietnamese subtitle validation preserves explicit numerical degree values and Celsius or Fahrenheit labels, and rejects an added scale where the source only says degrees.

English–Vietnamese clock validation also checks for a Vietnamese negation or contrast marker before a time explicitly rejected by the English pattern “, not [at] HH:MM”.
