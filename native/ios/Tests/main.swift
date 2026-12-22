import Foundation
let en = try CaptionParser.parse(Data("1\n00:00:00,000 --> 00:00:02,500\nDo not reboot the router.\n\n2\n00:00:03,000 --> 00:00:05,000\nWait until 6:15 a.m.".utf8))
let vi = try CaptionParser.parse(Data("WEBVTT\n\n00:00.000 --> 00:02.500\nĐừng khởi động lại bộ định tuyến.\n\n00:03.000 --> 00:05.000\nHãy đợi đến 6 giờ 15 sáng.".utf8))
precondition(en.count == 2 && en[1].start == 3 && en[0].end == 2.5)
precondition(CaptionParser.aligned(en, vi))
precondition(!CaptionParser.aligned(en, [vi[0]]))
precondition(!CaptionParser.aligned(en, [vi[1], vi[0]]))
do { _ = try CaptionParser.parse(Data("nonsense".utf8)); fatalError("Invalid captions accepted") } catch ImportError.invalidCaption {}
let lesson = Lesson(mediaName:"test.wav",title:"Original test",english:en,vietnamese:vi,position:3,saved:["1"])
let restored = try JSONDecoder().decode(Lesson.self, from: JSONEncoder().encode(lesson))
precondition(restored.position == 3 && restored.saved == ["1"] && restored.vietnamese == vi)
print("Native caption parser / paired alignment / JSON persistence passed")

let translated = try TranslationResult.alignedCues(source: en, responses: [(en[1].id, vi[1].text), (en[0].id, vi[0].text)])
precondition(translated == vi)
for bad in [[(en[0].id, vi[0].text)], [(en[0].id, vi[0].text), (en[0].id, vi[1].text)], [(en[0].id, en[0].text), (en[1].id, vi[1].text)], [(en[0].id, " "), (en[1].id, vi[1].text)]] {
    do { _ = try TranslationResult.alignedCues(source: en, responses: bad); fatalError("Invalid translation accepted") }
    catch ImportError.incompleteTranslation {}
}
var pending = Lesson(mediaName: "test.wav", title: "English only", english: en, vietnamese: [])
pending.translationSource = nil
let roundtrip = try JSONDecoder().decode(Lesson.self, from: JSONEncoder().encode(pending))
precondition(roundtrip.vietnamese.isEmpty && roundtrip.translationSource == nil)
print("Translation alignment, incomplete and source echo rejection, legacy optional metadata passed")
