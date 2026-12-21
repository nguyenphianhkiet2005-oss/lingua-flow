import assert from "node:assert/strict";
import test from "node:test";
import { correctKnownTranslation, preservesSubtitleFacts } from "../src/lib/ai/local-translation.ts";
import { alternateTranslationCacheId, checkAlternateTranslation } from "../src/lib/ai/alternate-translation.ts";
import { ALTERNATE_TRANSLATION_PACK_ID, LANGUAGE_PACKS, detectLanguagePackRuntime, getLanguagePack } from "../src/lib/ai/language-packs.ts";

test("registry exposes the verified English-Vietnamese pack without downloading it", () => {
  const pack = getLanguagePack("en-vi-optima-mt");
  assert.ok(pack);
  assert.equal(pack.modelId, "OptimaMT/en-vi");
  assert.equal(pack.license, "CC-BY-4.0");
  assert.equal(pack.status, "not-installed");
  assert.equal(pack.requiredDownloadMiB, 109.530159);
  assert.equal(pack.requiredFiles.some((file) => file.path.includes("encoder_model_quantized")), true);
  assert.equal(LANGUAGE_PACKS.length, 2);
});

test("runtime detection has a WASM-safe fallback", () => {
  assert.equal(detectLanguagePackRuntime(), "wasm");
});

test("corrects the recorded telescope output and preserves a valid alternative", () => {
  const source = "The telescope uses a mirror.";
  assert.equal(correctKnownTranslation(source, "Kính thiên văn trong gương."), "Kính thiên văn sử dụng một tấm gương.");
  assert.equal(correctKnownTranslation(source, "Kính thiên văn dùng gương."), "Kính thiên văn dùng gương.");
});

test("rejects the recorded incorrect train schedule and accepts the reference", () => {
  const source = "The train leaves at 7:15, not 7:50.";
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15, không phải là 1 giờ 50."), false);
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15, chứ không khởi hành lúc 7:50."), true);
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15 hoặc 7:50."), false);
});

test("checks negated quantities while accepting Vietnamese decimal notation", () => {
  const source = "The package weighs 2.5 kilograms, not 25.";
  assert.equal(preservesSubtitleFacts(source, "Gói tin này là gói phân bón, không phải 25."), false);
  assert.equal(preservesSubtitleFacts(source, "Kiện hàng nặng 2,5 kg, không phải 25 kg."), true);
  assert.equal(preservesSubtitleFacts(source, "Kiện hàng nặng 2,5 kg hoặc 25 kg."), false);
});

test("accepts recorded contextual text without numeric constraints", () => {
  assert.equal(preservesSubtitleFacts("The doors will not open until the train stops.", "Cửa sẽ không mở cho đến khi tàu dừng lại."), true);
  assert.equal(preservesSubtitleFacts("We sat on the river bank and watched the boats.", "Chúng tôi ngồi trên bờ sông và ngắm thuyền."), true);
});

test("preserves percentage values and units in Vietnamese subtitles", () => {
  const source = "The discount rose from 5 percent to 10 percent.";
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 5% lên 10 phần trăm."), true);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 5 lên 10."), false);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 10% lên 5%."), false);
  assert.equal(preservesSubtitleFacts("The rate was minus 2.5%.", "Tỷ lệ là âm 2,5 phần trăm."), true);
  assert.equal(preservesSubtitleFacts("The rate was minus 2.5%.", "Tỷ lệ là 2,5 phần trăm."), false);
});

test("distinguishes percentage points from relative percentages", () => {
  const source = "The rate rose by 5 percentage points, from 10% to 15%.";
  assert.equal(preservesSubtitleFacts(source, "Tỷ lệ tăng 5 điểm phần trăm, từ 10% lên 15%."), true);
  assert.equal(preservesSubtitleFacts(source, "Tỷ lệ tăng 5%, từ 10% lên 15%."), false);
  assert.equal(preservesSubtitleFacts("The rate rose by 5 percent.", "Tỷ lệ tăng 5 điểm phần trăm."), false);
});

test("retains the rejected percentage in an explicit correction", () => {
  const source = "The discount is 5%, not 10%.";
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá là 5%, không phải 10%."), true);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá là 5% hoặc 10%."), false);
});

test("repairs the recorded schedule mistranslation", () => {
  const source = "The train leaves at 7:15, not 7:50.";
  const raw = "Tàu khởi hành lúc 7:15, không phải là 1 giờ 50.";
  const revised = correctKnownTranslation(source, raw);
  assert.equal(revised, "Tàu khởi hành lúc 7:15, không phải 7:50.");
  assert.equal(preservesSubtitleFacts(source, revised), true);
  assert.equal(correctKnownTranslation("The train leaves at 7:15, not 1:50.", raw), raw);
});

test("recovers the truncated rejected clock time in an unseen bus cue", () => {
  const source = "The bus leaves at 8:10, not 8:30.";
  const raw = "Xe buýt rời bến lúc 8:10, không phải 8:";
  const corrected = correctKnownTranslation(source, raw);
  assert.equal(corrected, "Xe buýt rời bến lúc 8:10, không phải 8:30.");
  assert.equal(preservesSubtitleFacts(source, corrected), true);
});

test("keeps the model output when the correction is already accurate", () => {
  const source = "The meeting starts at 9:20, not 9:40.";
  const raw = "Buổi họp bắt đầu lúc 9 giờ 20 phút, chứ không phải 9:40.";
  assert.equal(correctKnownTranslation(source, raw), raw);
  assert.equal(preservesSubtitleFacts(source, raw), true);
});

test("does not recover a rejected clock if the first time or rejection was lost", () => {
  const source = "The bus leaves at 8:10, not 8:30.";
  for (const raw of [
    "Xe buýt rời bến lúc 6:10, không phải 8:",
    "Xe buýt rời bến lúc 8:10 hoặc 8:",
    "Xe buýt rời bến lúc 8:10, không phải 8:30 tại ga.",
    "Xe buýt rời bến lúc 8:10, không phải 8:20 tại ga.",
  ]) {
    assert.equal(correctKnownTranslation(source, raw), raw);
  }
  const raw = "Xe buýt rời bến lúc 8:10, không phải 8:";
  assert.equal(correctKnownTranslation("The bus leaves at 8:10 AM, not 8:30 PM.", raw), raw);
});

test("alternate model is opt-in, separate from the primary cache, and rejects lost quantities", () => {
  const pack = getLanguagePack(ALTERNATE_TRANSLATION_PACK_ID)!;
  assert.equal(pack.status, "not-installed");
  assert.equal(pack.sourceLanguage, "English");
  assert.equal(pack.targetLanguage, "Vietnamese");
  const id = alternateTranslationCacheId(pack.revision, "The firewall blocks unauthorized network traffic.");
  assert(id.startsWith("translation:en-vi-m2m100:"));
  assert.equal(checkAlternateTranslation("The firewall blocks unauthorized network traffic.", "Firewall chặn lưu lượng truy cập mạng không được phép."), "Firewall chặn lưu lượng truy cập mạng không được phép.");
  assert.throws(() => checkAlternateTranslation("The temperature fell to minus 2.5 degrees Celsius.", "Nhiệt độ giảm xuống mức thấp hơn 2.5 độ C."), /số liệu/);
  assert.throws(() => checkAlternateTranslation("A sentence.", ""), /không trả về/);
});

test("detects missing terms observed in real model output without claiming full semantic verification", async () => {
  const { modelSemanticWarning } = await import("../src/lib/ai/local-translation.ts");
  const examples = [
    ["The river bank was flooded after heavy rain.", "Nước sông ngập tràn sau cơn mưa lớn.", "Bờ sông bị ngập sau trận mưa lớn.", "river bank"],
    ["We saw the bright star through a small optical instrument.", "Chúng ta thấy ngôi sao sáng thông qua một thiết bị nhỏ.", "Chúng tôi nhìn thấy ngôi sao sáng qua một dụng cụ quang học nhỏ.", "optical instrument"],
    ["The file was not encrypted before it was sent.", "Tập tin không được ghi lại trước khi nó được gửi.", "Tệp không được mã hóa trước khi được gửi.", "encrypt"],
    ["The battery contains no mercury.", "Pin không chứa nguyên liệu.", "Pin không chứa thủy ngân.", "mercury"],
    ["The pressure dropped from 120 to 95 kilopascals.", "Áp suất giảm từ 120 xuống 95kg.", "Áp suất giảm từ 120 xuống 95 kPa.", "kilopascal"],
    ["The sensor measured 3.75 volts, not 37.5 volts.", "Đo 3.75, không phải 37.5.", "Cảm biến đo được 3,75 vôn, không phải 37,5 vôn.", "volt"],
  ];
  for (const [source, raw, reference, term] of examples) {
    assert(modelSemanticWarning(source, raw)?.includes(term));
    assert.equal(modelSemanticWarning(source, reference), undefined);
    assert.throws(() => checkAlternateTranslation(source, raw));
  }
  assert.equal(modelSemanticWarning("The bank approved her loan yesterday.", "Ngân hàng đã đồng ý cho cô ta vay vào hôm qua."), undefined);
  assert.equal(modelSemanticWarning("Mercury is close to the Sun.", "Sao Thủy ở gần Mặt Trời."), undefined);
  assert.equal(modelSemanticWarning("Do not open the door until the train stops.", "Đừng mở cửa cho đến khi tàu dừng lại."), undefined);
  assert.equal(modelSemanticWarning("The river banks were muddy.", "Ven sông lầy lội."), undefined);
  assert.equal(modelSemanticWarning("The battery contains no mercury.", "Pin không chứa Hg."), undefined);
});

test("rejects actual missing ampere and milligram units, including a rejected amount", () => {
  const motor = "The motor draws 8 amperes, not 18 amperes.";
  assert.equal(preservesSubtitleFacts(motor, "Động cơ kéo 8 con sóng, không phải 18 con."), false);
  assert.equal(preservesSubtitleFacts(motor, "Động cơ kéo 8 amper, không phải 18 amper."), true);
  assert.equal(preservesSubtitleFacts(motor, "Động cơ dùng 8 A hoặc 18 A."), false);
  const sample = "The sample weighs 4.2 milligrams, not 42 milligrams.";
  assert.equal(preservesSubtitleFacts(sample, "Mẫu kích thước 4.2 mg, không phải 42 m."), false);
  assert.equal(preservesSubtitleFacts(sample, "Mẫu nặng 4,2 miligam, không phải 42 miligam."), true);
  assert.equal(preservesSubtitleFacts("The fuse is rated at 15 amps.", "Cầu chì định mức 15 mg."), false);
  assert.equal(preservesSubtitleFacts("The fuse is rated at 15 amps.", "Cầu chì định mức 15 A."), true);
  assert.equal(preservesSubtitleFacts("Take 3mg per sample.", "Lấy 3 mg mỗi mẫu."), true);
  assert.equal(preservesSubtitleFacts("Take 3mg per sample.", "Lấy 30 mg mỗi mẫu."), false);
  assert.equal(preservesSubtitleFacts("Give item 8 a name.", "Đặt tên cho mục 8."), true);
});

test("rejects an impossible Vietnamese time of day observed in the model audit", () => {
  const source = "The pump stopped at 11:40 p.m.";
  assert.equal(preservesSubtitleFacts(source, "Máy bơm đã dừng lúc 11:40 chiều."), false);
  assert.equal(preservesSubtitleFacts(source, "Máy bơm đã dừng lúc 11:40 đêm."), true);
  assert.equal(preservesSubtitleFacts(source, "Máy bơm đã dừng lúc 23:40."), true);
  assert.equal(preservesSubtitleFacts("The class starts at 2:15 p.m.", "Lớp bắt đầu lúc 2:15 chiều."), true);
});

test("blocks observed omissions of cryptographic and electrical terms in both models", async () => {
  const { modelSemanticWarning } = await import("../src/lib/ai/local-translation.ts");
  const source = "The server never sends private keys.";
  assert.match(modelSemanticWarning(source, "Máy chủ không bao giờ cung cấp bí mật.") ?? "", /private key/);
  assert.equal(checkAlternateTranslation(source, "Máy chủ không bao giờ gửi khóa riêng."), "Máy chủ không bao giờ gửi khóa riêng.");
  assert.match(modelSemanticWarning("The technician replaced the faulty circuit breaker.", "Cái máy thay thế bộ phận.") ?? "", /circuit breaker/);
  assert.equal(modelSemanticWarning("Turn off the circuit breaker.", "Tắt bộ ngắt mạch."), undefined);
  assert.equal(modelSemanticWarning("Keep the private key offline.", "Giữ khóa bí mật ngoại tuyến."), undefined);
  assert.equal(modelSemanticWarning("She kept the private letter.", "Cô ấy giữ bức thư riêng."), undefined);
});

test("flags dropped technical actions and terms from observed model drafts, not physical switches", async () => {
 const { modelSemanticWarning } = await import("../src/lib/ai/local-translation.ts");
 const records = [
 ["The router did not forward the packet.","Bộ chỉ đường không chuyển hướng.","Bộ định tuyến đã không chuyển tiếp gói tin.","router"],
 ["The password expires after 90 days.","Mật khẩu chỉ sau 90 ngày.","Mật khẩu hết hạn sau 90 ngày.","password"],
 ["The switch is not connected to the router.","Công tắc không kết nối đến bộ định vị.","Bộ chuyển mạch không được kết nối với bộ định tuyến.","network switch"],
 ["Do not disconnect the device before the update finishes.","Không bỏ chọn thiết bị trước khi cập nhật.","Đừng ngắt kết nối thiết bị trước khi bản cập nhật hoàn tất.","disconnect"],
 ];
 for(const [source, raw, reference, term] of records){
   assert.match(modelSemanticWarning(source,raw)??"",new RegExp(term));
   assert.equal(modelSemanticWarning(source,reference),undefined,source);
 }
 assert.equal(modelSemanticWarning("The switch controls the lamp.","Công tắc điều khiển đèn."),undefined);
 assert.equal(modelSemanticWarning("The router sometimes forwards packets.","Router đôi khi chuyển tiếp gói tin."),undefined);
});

test("protects technical noun and action omissions observed in the Dec 21 CPU audit", async () => {
 const { modelSemanticWarning } = await import("../src/lib/ai/local-translation.ts");
 const records = [
 ["The backup failed because the disk was full.", "Lỗi chạy lại vì đĩa đã đầy.", "Việc sao lưu thất bại vì đĩa đã đầy.", "data backup"],
 ["The technician did not replace the fuse.", "Các đã không thay thế các cầu nối.", "Kỹ thuật viên đã không thay cầu chì.", "electrical fuse"],
 ["The certificate expires before the maintenance window begins.", "Chứng nhận trước khi cửa sổ bảo trì bắt đầu.", "Chứng chỉ hết hạn trước khi bắt đầu khoảng thời gian bảo trì.", "certificate expiry"],
 ["The encrypted file cannot be opened without the private key.", "Không thể mở tập tin nếu không có chìa khóa riêng tư.", "Tệp mã hóa không thể mở mà không có khóa riêng.", "encrypt"],
 ["Copy the encrypted messages to the archive.", "Sao chép các tin nhắn vào kho lưu trữ.", "Sao chép các tin nhắn đã mã hoá vào kho lưu trữ.", "encrypt"],
 ["Replace the blown fuse before restarting.", "Thay bộ nối bị hỏng trước khi khởi động lại.", "Thay cầu chì bị đứt trước khi khởi động lại.", "electrical fuse"],
 ];
 for (const [source,raw,reference,term] of records) {
   assert.match(modelSemanticWarning(source,raw)??"", new RegExp(term));
   assert.equal(modelSemanticWarning(source,reference),undefined,source);
   assert.throws(()=>checkAlternateTranslation(source,raw));
 }
 assert.equal(modelSemanticWarning("The backup singer was late.", "Ca sĩ hát bè đến muộn."),undefined);
 assert.equal(modelSemanticWarning("Fuse the pieces together.", "Ghép các mảnh lại với nhau."),undefined);
});

test("checks explicit voltage values and the rejected alternative, not merely the unit", () => {
 const source = "The battery supplies 12 volts, not 24 volts.";
 assert.equal(preservesSubtitleFacts(source,"Pin cung cấp 12 volt, không phải 24 volt."),true);
 assert.equal(preservesSubtitleFacts(source,"Pin cung cấp 12 V."),false);
 assert.equal(preservesSubtitleFacts(source,"Pin cung cấp 24 vôn, không phải 12 vôn."),false);
 assert.equal(preservesSubtitleFacts(source,"Pin cung cấp 12 V hoặc 24 V."),false);
 assert.equal(preservesSubtitleFacts("The charger provides 19 volts.","Bộ sạc cung cấp 19 V."),true);
 assert.equal(preservesSubtitleFacts("The charger provides 19 volts.","Bộ sạc cung cấp 91 V."),false);
 assert.equal(preservesSubtitleFacts("Chapter 12 is on the exam.","Chương 12 có trong bài thi."),true);
});

test("preserves model clock typography without treating wrong day-parts as valid", () => {
 const source="The lab opens at 9:25 a.m. and closes at 4:10 p.m.";
 const raw="Phòng thí nghiệm mở cửa lúc 9: 25 sáng và đóng cửa lúc 4: 10 chiều.";
 assert.equal(preservesSubtitleFacts(source,raw),true);
 assert.equal(preservesSubtitleFacts(source,raw.replace("chiều","sáng")),false);
 assert.equal(preservesSubtitleFacts(source,raw.replace("4: 10","4: 50")),false);
});

test("restores an omitted source clock period only with matching digits and explicit time context", () => {
 assert.equal(correctKnownTranslation("The pump stopped at 11:40 p.m.", "Bơm dừng lại lúc 11:40."),"Bơm dừng lại lúc 23:40.");
 assert.equal(checkAlternateTranslation("The shop closes at 7:35 p.m.", "Cửa hàng đóng cửa lúc 7:35."),"Cửa hàng đóng cửa lúc 19:35.");
 assert.equal(correctKnownTranslation("The show begins at 8:45 a.m.", "Buổi diễn bắt đầu vào 8: 45."),"Buổi diễn bắt đầu vào 8:45 sáng.");
 assert.equal(correctKnownTranslation("The train arrives at 12:10 a.m.", "Tàu đến lúc 12:10."),"Tàu đến lúc 00:10.");
 assert.equal(correctKnownTranslation("The clinic opens at 8:35 a.m. and closes at 6:20 p.m.", "Phòng khám mở cửa lúc 8:35 và đóng cửa lúc 6:20."),"Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20.");
 const source="The museum closes at 10:35 p.m.";
 for(const raw of ["Bảo tàng đóng cửa lúc 10:35 sáng.","Bảo tàng đóng cửa lúc 8:35.","Tỷ lệ 10:35.","Bảo tàng đóng cửa lúc 10:35 a.m."]){
   assert.equal(correctKnownTranslation(source,raw),raw);
   assert.equal(preservesSubtitleFacts(source,raw),false);
 }
});

test("blocks observed opening action and electrical component omissions", async () => {
 const { modelSemanticWarning } = await import("../src/lib/ai/local-translation.ts");
 const hours="The clinic opens at 8:35 a.m. and closes at 6:20 p.m.";
 const repaired=correctKnownTranslation(hours,"Phòng khám lúc 8:35 sáng và đóng cửa lúc 6 giờ 20 phút.");
 assert.equal(repaired,"Phòng khám lúc 8:35 sáng và đóng cửa lúc 18:20.");
 assert.match(modelSemanticWarning(hours,repaired)??"",/opening/);
 assert.equal(modelSemanticWarning(hours,"Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20."),undefined);
 assert.equal(modelSemanticWarning("The door opens at 3:00.","Cửa mở lúc 3:00."),undefined);
 const current="The current flows through the resistor, not the capacitor.";
 assert.match(modelSemanticWarning(current,"Dòng chảy qua tĩnh mạch, không phải tụ điện.")??"",/resistor/);
 assert.match(modelSemanticWarning(current,"Dòng điện chạy qua điện trở, không phải máy điều khiển.")??"",/capacitor/);
 assert.equal(modelSemanticWarning(current,"Dòng điện chạy qua điện trở, không phải tụ điện."),undefined);
 const network="The firewall allows traffic from the internal network but denies traffic from the internet.";
 assert.match(modelSemanticWarning(network,"Các bức tường cho phép giao thông từ nội bộ mạng nhưng giao thông từ internet.")??"",/firewall/);
 assert.equal(modelSemanticWarning(network,"Tường lửa cho phép lưu lượng từ mạng nội bộ nhưng từ chối lưu lượng từ Internet."),undefined);
});
