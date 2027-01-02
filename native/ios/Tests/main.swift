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

let draftA = URL(fileURLWithPath: "/tmp/learner-A.wav")
let draftB = URL(fileURLWithPath: "/tmp/learner-B.wav")
let mediaRequest = LocalDocumentRequest(target: .media(previous: nil, source: []))
precondition(mediaRequest.matches(draft: nil, source: [], lesson: nil))
precondition(!mediaRequest.matches(draft: draftA, source: [], lesson: nil))
let englishRequest = LocalDocumentRequest(target: .english(draft: draftA, source: []))
precondition(englishRequest.matches(draft: draftA, source: [], lesson: nil))
precondition(!englishRequest.matches(draft: draftB, source: [], lesson: nil))
precondition(!englishRequest.matches(draft: draftA, source: en, lesson: nil))
let targetRequest = LocalDocumentRequest(target: .vietnamese(draft: draftA, source: en))
precondition(targetRequest.matches(draft: draftA, source: en, lesson: nil))
precondition(!targetRequest.matches(draft: draftA, source: [en[0]], lesson: nil))
var untranslated = lesson
untranslated.vietnamese = []
let trackRequest = LocalDocumentRequest(target: .lessonVietnamese(mediaName: lesson.mediaName, source: en))
precondition(trackRequest.matches(draft: nil, source: [], lesson: untranslated))
precondition(!trackRequest.matches(draft: nil, source: [], lesson: lesson))
precondition(!trackRequest.matches(draft: nil, source: [], lesson: nil))
precondition(trackRequest.id != LocalDocumentRequest(target: trackRequest.target).id)
// A paste sheet may remain open while an external callback updates the lesson.
let replacedSource = Lesson(mediaName: lesson.mediaName, title: lesson.title, english: [en[0]], vietnamese: [])
precondition(!trackRequest.matches(draft: nil, source: [], lesson: replacedSource))
let replacedLesson = Lesson(mediaName: "new-lesson.wav", title: "Other lesson", english: en, vietnamese: [])
precondition(!trackRequest.matches(draft: nil, source: [], lesson: replacedLesson))
var handoff = LocalDocumentHandoff()
var presentedRequest: LocalDocumentRequest? = mediaRequest
handoff.begin(mediaRequest)
// Reproduce the real UIKit ordering: item binding clears before delegate.
presentedRequest = nil
precondition(presentedRequest == nil && handoff.finish(mediaRequest),
             "System dismissal before selection must not reject its current callback")
precondition(!handoff.finish(mediaRequest), "Duplicate callback must not commit twice")
handoff.begin(englishRequest)
handoff.begin(targetRequest)
precondition(!handoff.finish(englishRequest), "Old selection or cancellation must not consume a newer request")
precondition(handoff.finish(targetRequest))
handoff.begin(trackRequest)
precondition(handoff.finish(trackRequest), "Cancellation also retires its own token")
precondition(!handoff.finish(trackRequest))
print("Local Files request identity, dismissal-before-delegate and one-shot handoff passed")

let captionFolder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
try FileManager.default.createDirectory(at: captionFolder, withIntermediateDirectories: true)
defer { try? FileManager.default.removeItem(at: captionFolder) }
let captionFile = captionFolder.appendingPathComponent("learner.srt")
let captionPrefix = Data("1\n00:00:00,000 --> 00:00:02,000\nDo not close the valve before 7:30.\n".utf8)
try captionPrefix.write(to: captionFile)
let readCues = try CaptionParser.readFile(captionFile)
precondition(readCues.count == 1 && readCues[0].text == "Do not close the valve before 7:30.")
// A syntactically valid prefix must not turn a too-large file into a partial lesson.
var oversizedCaption = captionPrefix
oversizedCaption.append(Data(repeating: 32, count: CaptionParser.maximumBytes - captionPrefix.count))
try oversizedCaption.write(to: captionFile)
let exactLimit = try CaptionParser.readFile(captionFile)
precondition(exactLimit == readCues)
oversizedCaption.append(32)
try oversizedCaption.write(to: captionFile)
do { _ = try CaptionParser.readFile(captionFile); fatalError("Oversized Files document accepted") }
catch ImportError.oversized {}
do { _ = try CaptionParser.readFile(captionFolder); fatalError("Directory accepted as captions") }
catch ImportError.invalidCaption {}
do { _ = try CaptionParser.readFile(URL(string: "https://example.invalid/captions.srt")!); fatalError("Network URL accepted as local captions") }
catch ImportError.invalidCaption {}
print("Native bounded local caption file read: valid, exact byte limit, oversized valid prefix, directory and remote rejection passed")

let lowFrameRateBoundary = Cue(id: "frame-boundary", start: 4.083, end: 9.255, text: "Read access")
precondition(lowFrameRateBoundary.pausedStudyPosition >= 4.125326)
precondition(lowFrameRateBoundary.pausedStudyPosition < lowFrameRateBoundary.end)
let shortCue = Cue(id: "short", start: 2, end: 2.04, text: "Go")
precondition(abs(shortCue.pausedStudyPosition - 2.02) < 0.000001)
precondition(en.allSatisfy { $0.pausedStudyPosition > $0.start && $0.pausedStudyPosition < $0.end })
print("Paused study target stays within cue and clears observed video-frame boundary")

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

let ytID = "M7lc1UVf-VE"
let sharedDraft = "An original learning clip\nhttps://youtu.be/\(ytID)?si=example"
let acceptedSharedDraft = try YouTubeLink.pastedText([sharedDraft])
precondition(acceptedSharedDraft == sharedDraft)
let acceptedSharedID = try YouTubeLink.sharedVideoID(acceptedSharedDraft)
precondition(acceptedSharedID == ytID)
for rejected in [[], [" "], [sharedDraft, "https://youtu.be/aaaaaaaaaaa"],
                 [String(repeating: "é", count: YouTubeLink.maximumSharedInputBytes / 2 + 1)]] {
    do { _ = try YouTubeLink.pastedText(rejected); fatalError("Invalid clipboard link draft accepted") }
    catch YouTubeImportError.invalidLink {}
}
let invalidSharedDraft = try YouTubeLink.pastedText(["https://example.invalid/not-youtube"])
do { _ = try YouTubeLink.sharedVideoID(invalidSharedDraft); fatalError("Pasted invalid link opened") }
catch YouTubeImportError.invalidLink {}
for url in [
    "https://www.youtube.com/watch?v=\(ytID)&list=PLexample",
    "https://youtu.be/\(ytID)?si=example",
    "https://m.youtube.com/shorts/\(ytID)"
] {
    let parsed = try YouTubeLink.videoID(url)
    precondition(parsed == ytID)
}
for bad in ["http://youtu.be/\(ytID)", "https://youtu.be.evil.test/\(ytID)",
            "https://user@youtu.be/\(ytID)", "https://youtu.be:8443/\(ytID)",
            "https://www.youtube.com/watch?v=\(ytID)&v=aaaaaaaaaaa", "https://youtu.be/short"] {
    do { _ = try YouTubeLink.videoID(bad); fatalError("Accepted unsafe link: \(bad)") }
    catch YouTubeImportError.invalidLink {}
}
do { _ = try YouTubeLink.videoID("https://www.youtube.com/playlist?list=PLexample"); fatalError("Playlist was treated as one video") }
catch YouTubeImportError.playlistOnly {}
var shelf = YouTubeShelf()
try shelf.open(ytID)
var yt = shelf.current!
try yt.attach(en, vietnamese: false, duration: 30)
try yt.attach(vi, vietnamese: true, duration: 30)
yt.saved.insert(en[0].id)
yt.position = en[0].start + 0.2
shelf.lessons[ytID] = yt
do { try yt.attach(en, vietnamese: false, duration: 30); fatalError("Overwrote source captions") }
catch YouTubeImportError.captionsAlreadyExist {}
var separate = YouTubeLesson(videoID: "aaaaaaaaaaa")
do { try separate.attach(en, vietnamese: false, duration: 0.1); fatalError("Accepted out-of-range captions") }
catch YouTubeImportError.invalidDuration {}
try shelf.open(separate.videoID)
let encodedShelf = try JSONEncoder().encode(shelf)
var restoredShelf = try JSONDecoder().decode(YouTubeShelf.self, from: encodedShelf)
try restoredShelf.open(ytID)
precondition(restoredShelf.current == yt && restoredShelf.current?.active(at: yt.position) == en[0])
precondition(restoredShelf.lessons.count == 2)
print("YouTube link validation, paired caption attachment, independent storage and restore passed")

// Original learner-supplied timed text, not a live caption retrieval result.
var pastedShelf = YouTubeShelf()
try pastedShelf.open(ytID)
let beforePaste = pastedShelf.current!
let pasteEN = "1\n00:00:01,000 --> 00:00:04,000\nDo not reset the sensor before 7:15.\n"
let pasteVI = "WEBVTT\n\n00:01.000 --> 00:04.000\nĐừng đặt lại cảm biến trước 7 giờ 15.\n"
let clipboardRequest = UUID()
let editedRevision = UUID()
precondition(CaptionClipboardDraft.canAccept(request: clipboardRequest, current: clipboardRequest, text: ""))
precondition(!CaptionClipboardDraft.canAccept(request: clipboardRequest, current: clipboardRequest, text: "learner draft"))
precondition(!CaptionClipboardDraft.canAccept(request: clipboardRequest, current: editedRevision, text: ""),
             "A late system paste must not undo an intervening edit/clear")
precondition(CaptionClipboardDraft.canAccept(request: editedRevision, current: editedRevision, text: ""))
let validatedClipboard = try CaptionClipboardDraft.validatedText([pasteEN])
precondition(validatedClipboard == pasteEN, "Valid clipboard content must remain unchanged")
for invalidClipboard in [[], ["  \n"], [pasteEN, pasteVI]] {
    do {
        _ = try CaptionClipboardDraft.validatedText(invalidClipboard)
        fatalError("Accepted empty or ambiguous clipboard")
    } catch ImportError.invalidCaption {}
}
do {
    _ = try CaptionClipboardDraft.validatedText([String(repeating: "a", count: CaptionParser.maximumBytes + 1)])
    fatalError("Accepted oversized clipboard draft")
} catch ImportError.oversized {}

do {
    try pastedShelf.attachPastedCaption(videoID: ytID, text: "No timestamps", target: false, duration: 8)
    fatalError("Accepted untimed text")
} catch ImportError.invalidCaption {}
do {
    try pastedShelf.attachPastedCaption(videoID: ytID, text: String(repeating: "a", count: CaptionParser.maximumBytes + 1), target: false, duration: 8)
    fatalError("Accepted oversized pasted caption")
} catch ImportError.oversized {}
precondition(pastedShelf.current == beforePaste)
try pastedShelf.attachPastedCaption(videoID: ytID, text: pasteEN, target: false, duration: 8)
let englishOnly = pastedShelf.current!
precondition(englishOnly.english.first?.text == "Do not reset the sensor before 7:15.")
do {
    try pastedShelf.attachPastedCaption(videoID: ytID, text: pasteVI.replacingOccurrences(of: "00:04.000", with: "00:06.000"), target: true, duration: 8)
    fatalError("Accepted mismatched translated timestamps")
} catch ImportError.misaligned {}
precondition(pastedShelf.current == englishOnly)
try pastedShelf.open(separate.videoID)
do {
    try pastedShelf.attachPastedCaption(videoID: ytID, text: pasteVI, target: true, duration: 8)
    fatalError("Attached pasted caption to inactive lesson")
} catch ImportError.staleTranslation {}
try pastedShelf.open(ytID)
var withProgress = pastedShelf.current!
withProgress.position = 2
pastedShelf.lessons[ytID] = withProgress
try pastedShelf.toggleSavedCue(videoID: ytID, cue: withProgress.english[0])
try pastedShelf.attachPastedCaption(videoID: ytID, text: pasteVI, target: true, duration: 8)
let pastedReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(pastedShelf))
precondition(pastedReload.current?.active(at: 2)?.text == "Do not reset the sensor before 7:15.")
precondition(pastedReload.current?.translationText(for: withProgress.english[0]) == "Đừng đặt lại cảm biến trước 7 giờ 15.")
precondition(pastedReload.current?.position == 2 && pastedReload.current?.saved == ["0"])
precondition(pastedReload.current?.hasSavedReview == true)
var bookmarkShelf = pastedReload
try bookmarkShelf.toggleSavedCue(videoID: ytID, cue: withProgress.english[0])
precondition(bookmarkShelf.current?.saved.isEmpty == true && bookmarkShelf.current?.hasSavedReview == false)
try bookmarkShelf.toggleSavedCue(videoID: ytID, cue: withProgress.english[0])
precondition(bookmarkShelf.current == pastedReload.current, "Bookmark toggling preserves translated text and position")
try bookmarkShelf.open(separate.videoID)
let otherBeforeBookmark = bookmarkShelf.current
do {
    try bookmarkShelf.toggleSavedCue(videoID: ytID, cue: withProgress.english[0])
    fatalError("Bookmarked inactive lesson")
} catch ImportError.staleTranslation {}
precondition(bookmarkShelf.current == otherBeforeBookmark && bookmarkShelf.lessons[ytID] == pastedReload.current)
try bookmarkShelf.open(ytID)
let beforeInvalidBookmark = bookmarkShelf.current
do {
    try bookmarkShelf.toggleSavedCue(videoID: ytID, cue: Cue(id: "0", start: 1, end: 4, text: "Changed cue"))
    fatalError("Bookmarked stale cue sharing an ID")
} catch ImportError.staleTranslation {}
precondition(bookmarkShelf.current == beforeInvalidBookmark)
precondition(!beforePaste.hasSavedReview && !englishOnly.hasSavedReview)
var orphanReview = englishOnly
orphanReview.saved = ["missing-cue"]
precondition(!orphanReview.hasSavedReview)
do {
    try pastedShelf.attachPastedCaption(videoID: ytID, text: pasteVI, target: true, duration: 8)
    fatalError("Overwrote pasted translation track")
} catch YouTubeImportError.captionsAlreadyExist {}
precondition(pastedShelf.current == pastedReload.current)
print("Explicit SRT/VTT pasted captions: invalid and oversized rejection, aligned attachment, stale request and durable restore passed")

// Actual temp documents, no picker bypass in the app. Delayed callback from A
// after opening B must neither read an invalid URL nor attach subtitles to B.
let fileEN = captionFolder.appendingPathComponent("source.srt")
let fileVI = captionFolder.appendingPathComponent("translation.vtt")
try Data(pasteEN.utf8).write(to: fileEN)
try Data(pasteVI.utf8).write(to: fileVI)
var fileShelf = YouTubeShelf()
try fileShelf.open(ytID)
try fileShelf.attachCaptionFile(videoID: ytID, url: fileEN, target: false, duration: 8)
var fileProgress = fileShelf.current!
fileProgress.position = 2
fileProgress.saved.insert("0")
fileShelf.lessons[ytID] = fileProgress
try fileShelf.open(separate.videoID)
let beforeOther = fileShelf.current!
for delayed in [fileVI, URL(string: "https://example.invalid/captions.vtt")!] {
    do {
        try fileShelf.attachCaptionFile(videoID: ytID, url: delayed, target: true, duration: 8)
        fatalError("Attached a delayed Files result to inactive lesson")
    } catch ImportError.staleTranslation {}
}
precondition(fileShelf.current == beforeOther && fileShelf.lessons[ytID] == fileProgress)
try fileShelf.open(ytID)
try fileShelf.attachCaptionFile(videoID: ytID, url: fileVI, target: true, duration: 8)
let fileReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(fileShelf))
precondition(fileReload.current?.translationText(for: fileProgress.english[0]) == "Đừng đặt lại cảm biến trước 7 giờ 15.")
precondition(fileReload.current?.position == 2 && fileReload.current?.saved == ["0"])
do {
    try fileShelf.attachCaptionFile(videoID: ytID, url: fileVI, target: true, duration: 8)
    fatalError("Overwrote learner's translation from Files")
} catch YouTubeImportError.captionsAlreadyExist {}
precondition(fileShelf.current == fileReload.current)
print("YouTube Files caption ownership: stale request rejected before read, progress preserved, valid retry and durable reload passed")

// Authorized timed text may be attached before the real iframe reports its
// duration. Later shorter-video evidence must prevent false synchronized
// highlights/seek/repeat without erasing text or the learner's saved state.
var lateDuration = YouTubeLesson(videoID: ytID)
let timing = [
    Cue(id: "valid", start: 0.5, end: 2.5, text: "Check the pressure."),
    Cue(id: "crosses", start: 3, end: 9, text: "Do not open the valve."),
    Cue(id: "past", start: 8, end: 10, text: "Record the result.")
]
try lateDuration.attach(timing, vietnamese: false, duration: nil)
lateDuration.saved = ["crosses", "past"]
try lateDuration.setWordNote(cue: timing[1], term: "valve", expected: nil, meaning: "van")
let originalTiming = lateDuration
var knownDuration = YouTubeLesson(videoID: ytID)
do {
    try knownDuration.attach(timing, vietnamese: false, duration: 5)
    fatalError("Out-of-range timed track accepted despite known duration")
} catch YouTubeImportError.invalidDuration {}
precondition(knownDuration.english.isEmpty)
precondition(lateDuration.playableCue(at: 1, duration: nil) == nil)
precondition(lateDuration.playableCue(at: 1, duration: 5)?.id == "valid")
precondition(lateDuration.playableCue(at: 4, duration: 5) == nil)
precondition(lateDuration.playableCue(at: 8, duration: 5) == nil)
precondition(!YouTubeLesson.canPlay(timing[1], duration: 5))
precondition(!YouTubeLesson.canPlay(timing[2], duration: 5))
precondition(!YouTubeLesson.canPlay(timing[0], duration: .infinity))
precondition(!YouTubeLesson.canPlay(Cue(id: "at-end", start: 5, end: 5.2, text: "End."), duration: 5))
precondition(YouTubeLesson.canPlay(Cue(id: "rounding", start: 4, end: 5.2, text: "Finish."), duration: 5))
precondition(lateDuration.playableCue(at: 4, duration: 12)?.id == "crosses")
let unchangedTiming = try JSONDecoder().decode(YouTubeLesson.self, from: JSONEncoder().encode(lateDuration))
precondition(unchangedTiming == originalTiming)
print("Late YouTube duration: unknown/shorter clocks block invalid cue playback; restored duration, valid cues and saved text preserved")


for (width, height) in [(390.0, 844.0), (360.0, 800.0), (768.0, 1024.0), (834.0, 1194.0)] {
    let layout = YouTubeStudyLayout(width: width, height: height)
    precondition(!layout.sideBySide && layout.canEmbed && layout.playerWidth == width)
    precondition(layout.playerHeight <= height * 0.42)
}
for (width, height) in [(1024.0, 768.0), (1194.0, 834.0), (844.0, 390.0)] {
    let layout = YouTubeStudyLayout(width: width, height: height)
    precondition(layout.sideBySide && layout.canEmbed && layout.playerWidth < width * 0.5)
}
precondition(!YouTubeStudyLayout(width: 190, height: 800).canEmbed)
precondition(!YouTubeStudyLayout(width: 400, height: 180).canEmbed)
precondition(YouTubeStudyMode.playback.usesPlayer && !YouTubeStudyMode.playback.startsSavedOnly)
precondition(!YouTubeStudyMode.prepareCaptions.usesPlayer && !YouTubeStudyMode.prepareCaptions.startsSavedOnly)
precondition(!YouTubeStudyMode.savedReview.usesPlayer && YouTubeStudyMode.savedReview.startsSavedOnly)
precondition(!YouTubeStudyMode.readCaptions.usesPlayer && !YouTubeStudyMode.readCaptions.startsSavedOnly)
print("YouTube study layout: portrait phone/tablet, wide tablet/phone, minimum embed viewport passed")

// Source-first YouTube translation contract: fresh result, old response, manual
// race and failed output cannot overwrite captions or current learner progress.
var translationShelf = YouTubeShelf()
try translationShelf.open(ytID)
var sourceOnly = translationShelf.current!
precondition(sourceOnly.offlineStudyMode == .prepareCaptions)
try sourceOnly.attach(en, vietnamese: false, duration: 30)
precondition(sourceOnly.offlineStudyMode == .prepareCaptions)
sourceOnly.position = 3.2
sourceOnly.saved = [en[1].id]
translationShelf.lessons[ytID] = sourceOnly
let responses = [(en[1].id, vi[1].text), (en[0].id, vi[0].text)]
do {
    try translationShelf.applyDeviceTranslation(videoID: ytID, source: en, responses: [(en[0].id, en[0].text), (en[1].id, vi[1].text)])
    fatalError("Source echo stored as translation")
} catch ImportError.incompleteTranslation {}
precondition(translationShelf.current == sourceOnly)
try translationShelf.open(separate.videoID)
do {
    try translationShelf.applyDeviceTranslation(videoID: ytID, source: en, responses: responses)
    fatalError("Applied translation after changing lessons")
} catch ImportError.staleTranslation {}
try translationShelf.open(ytID)
precondition(translationShelf.current == sourceOnly)
var manualShelf = translationShelf
var manualLesson = sourceOnly
try manualLesson.attach(vi, vietnamese: true, duration: 30)
precondition(manualLesson.offlineStudyMode == .readCaptions)
manualShelf.lessons[ytID] = manualLesson
do {
    try manualShelf.applyDeviceTranslation(videoID: ytID, source: en, responses: responses)
    fatalError("Overwrote manually attached translation")
} catch ImportError.staleTranslation {}
precondition(manualShelf.current == manualLesson)
try translationShelf.applyDeviceTranslation(videoID: ytID, source: en, responses: responses)
let translatedShelf = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(translationShelf))
precondition(translatedShelf.current?.vietnamese == vi)
precondition(translatedShelf.current?.translationSource == "apple-device")
precondition(translatedShelf.current?.offlineStudyMode == .readCaptions)
precondition(translatedShelf.current?.position == 3.2 && translatedShelf.current?.saved == [en[1].id])
print("YouTube translation fixture contract: stale, source-echo and manual overwrite rejection; aligned translation and progress restore passed")

// Simulated provider responses to unseen measurement captions: no network/model
// result is claimed. A numerically wrong result must not become a durable track.
let decimalSource = [
    Cue(id: "decimal-0", start: 1, end: 4, text: "Do not cool the sample below minus 2.5 degrees at 7:15."),
    Cue(id: "decimal-1", start: 4, end: 8, text: "The calibrated sensor reads 03.20 kg and 1.25 kg.")
]
let decimalGood = [(decimalSource[0].id, "Đừng làm lạnh mẫu xuống dưới âm 2,50 độ lúc 7 giờ 15."),
                   (decimalSource[1].id, "Cảm biến đã hiệu chuẩn đọc 3,2 kg và 1.25 kg.")]
let decimalResult = try TranslationResult.alignedCues(source: decimalSource, responses: decimalGood)
precondition(decimalResult.map(\.text) == decimalGood.map { $0.1 })
precondition(decimalResult.map(\.start) == decimalSource.map(\.start))
var decimalShelf = YouTubeShelf()
try decimalShelf.open(ytID)
var decimalLesson = decimalShelf.current!
try decimalLesson.attach(decimalSource, vietnamese: false, duration: 10)
decimalLesson.position = 5
decimalLesson.saved = [decimalSource[0].id]
decimalShelf.lessons[ytID] = decimalLesson
for bad in ["Đừng làm lạnh mẫu xuống dưới âm 5,2 độ lúc 7 giờ 15.",
            "Đừng làm lạnh mẫu xuống dưới 2,5 độ lúc 7 giờ 15.",
            "Đừng làm lạnh mẫu quá mức lúc 7 giờ 15."] {
    do {
        try decimalShelf.applyDeviceTranslation(videoID: ytID, source: decimalSource,
            responses: [(decimalSource[0].id, bad), decimalGood[1]])
        fatalError("Changed explicit decimal accepted")
    } catch ImportError.changedDecimal {}
    precondition(decimalShelf.current == decimalLesson)
}
do {
    try decimalShelf.applyDeviceTranslation(videoID: ytID, source: decimalSource,
        responses: [decimalGood[0], (decimalSource[1].id, "Cảm biến đọc 3,2 kg và 3,2 kg.")])
    fatalError("Changed second quantity accepted")
} catch ImportError.changedDecimal {}
precondition(decimalShelf.current == decimalLesson)
try decimalShelf.applyDeviceTranslation(videoID: ytID, source: decimalSource, responses: decimalGood)
let decimalReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(decimalShelf))
precondition(decimalReload.current?.vietnamese == decimalResult)
precondition(decimalReload.current?.position == 5 && decimalReload.current?.saved == decimalLesson.saved)
print("Explicit decimal guard fixture: sign, changed/missing/replaced quantity, locale normalization, preserved progress and reload passed")

// Authored, previously unseen clock fixtures. These are simulated responses,
// not actual model output. Numeric time guard protects persisted lesson data.
let clockSource = [
    Cue(id: "clock-0", start: 1, end: 4, text: "Do not start the backup before 11:55 p.m.; check it again at 12:05 a.m."),
    Cue(id: "clock-1", start: 4, end: 8, text: "The technician will arrive at 7:05 AM.")
]
let clockGood = [(clockSource[0].id, "Đừng bắt đầu sao lưu trước 23h55; kiểm tra lại lúc 00:05."),
                 (clockSource[1].id, "Kỹ thuật viên sẽ đến lúc 7 giờ 5 phút sáng.")]
let clockResult = try TranslationResult.alignedCues(source: clockSource, responses: clockGood)
precondition(clockResult.map(\.text) == clockGood.map { $0.1 })
var clockShelf = YouTubeShelf()
try clockShelf.open(ytID)
var clockLesson = clockShelf.current!
try clockLesson.attach(clockSource, vietnamese: false, duration: 10)
clockLesson.position = 5
clockLesson.saved = [clockSource[0].id]
clockShelf.lessons[ytID] = clockLesson
for wrong in [
    "Đừng bắt đầu sao lưu trước 11 giờ 55 sáng; kiểm tra lại lúc 00:05.",
    "Đừng bắt đầu sao lưu trước 23h50; kiểm tra lại lúc 00:05.",
    "Đừng bắt đầu sao lưu trước 00:05; kiểm tra lại lúc 23h55.",
    "Đừng bắt đầu sao lưu trước 23h55; kiểm tra lại sau.",
    "Đừng bắt đầu sao lưu trước 23h55; kiểm tra lại lúc 12 giờ 05 trưa."
] {
    do {
        try clockShelf.applyDeviceTranslation(videoID: ytID, source: clockSource,
            responses: [(clockSource[0].id, wrong), clockGood[1]])
        fatalError("Changed or missing explicit clock accepted")
    } catch ImportError.changedClock {}
    precondition(clockShelf.current == clockLesson)
}
try clockShelf.applyDeviceTranslation(videoID: ytID, source: clockSource, responses: clockGood)
let clockReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(clockShelf))
precondition(clockReload.current?.vietnamese == clockResult)
precondition(clockReload.current?.position == clockLesson.position && clockReload.current?.saved == clockLesson.saved)
let ambiguous = [Cue(id: "ratio", start: 0, end: 1, text: "Use a ratio of 2:05 at 7:15.")]
let ambiguousResult = try TranslationResult.alignedCues(source: ambiguous,
    responses: [("ratio", "Dùng tỷ lệ 2:05 lúc 7 giờ 15.")])
precondition(ambiguousResult.count == 1, "Do not impose AM/PM meaning on unmarked clock-like text")
print("Explicit AM/PM clock fixture: minute, daypart, order, omission, progress and reload passed")

// Non-translations that change only formatting must not become bilingual study
// captions or learner corrections. New authored fixtures, not model output.
let echoSource = Cue(id: "echo-format", start: 1, end: 4, text: "Don't restart the pressure sensor.")
let echoVariants = ["DON’T RESTART THE PRESSURE SENSOR!", "Don't restart\n the pressure sensor", "“Don't restart the pressure sensor.”", "..."]
var echoShelf = YouTubeShelf()
try echoShelf.open(ytID)
var echoLesson = echoShelf.current!
try echoLesson.attach([echoSource], vietnamese: false, duration: 10)
echoLesson.position = 2
echoLesson.saved = [echoSource.id]
echoShelf.lessons[ytID] = echoLesson
for variant in echoVariants {
    do {
        try echoShelf.applyDeviceTranslation(videoID: ytID, source: [echoSource], responses: [(echoSource.id, variant)])
        fatalError("Formatting-only translation accepted")
    } catch ImportError.incompleteTranslation {}
    precondition(echoShelf.current == echoLesson)
    do {
        try echoShelf.editTranslation(videoID: ytID, cue: echoSource, expected: nil, text: variant)
        fatalError("Formatting-only learner correction accepted")
    } catch ImportError.incompleteTranslation {}
    precondition(echoShelf.current == echoLesson)
}
let echoVietnamese = "Đừng khởi động lại cảm biến áp suất."
try echoShelf.applyDeviceTranslation(videoID: ytID, source: [echoSource], responses: [(echoSource.id, echoVietnamese)])
let echoReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(echoShelf))
precondition(echoReload.current?.translationText(for: echoSource) == echoVietnamese)
precondition(echoReload.current?.position == 2 && echoReload.current?.saved == [echoSource.id])
precondition(TranslationResult.hasDistinctContent("à", from: "a"), "Accents are meaningful")
precondition(!TranslationResult.hasDistinctContent("a\u{0300}", from: "à"), "Canonically equivalent text is still an echo")
print("Formatting-only echo rejection, accented text, correction, preserved progress and reload passed")

// Partial learner correction, late generated track and stale edits.
// Existing Codable records still decode without the optional edits field.
var editedLocal = Lesson(mediaName: "manual", title: "Source only", english: en, vietnamese: [])
try editedLocal.editTranslation(cue: en[0], expected: nil, text: "  Đừng khởi động lại bộ định tuyến.  ")
precondition(editedLocal.translationText(for: en[0]) == vi[0].text)
precondition(editedLocal.translationText(for: en[1]) == nil && editedLocal.vietnamese.isEmpty)
do {
    try editedLocal.editTranslation(cue: en[0], expected: nil, text: "Stale edit")
    fatalError("Overwrote newer edit")
} catch ImportError.staleTranslation {}
do {
    try editedLocal.editTranslation(cue: en[1], expected: nil, text: en[1].text)
    fatalError("Stored source echo")
} catch ImportError.incompleteTranslation {}
editedLocal.vietnamese = vi
editedLocal.translationSource = "apple-device"
precondition(editedLocal.translationLabel(for: en[0]).contains("do bạn chỉnh"))
precondition(editedLocal.translationLabel(for: en[1]).contains("tự động"))
let beforeUnchangedLocal = editedLocal
try editedLocal.editTranslation(cue: en[1], expected: vi[1].text, text: "  " + vi[1].text + "  ")
precondition(editedLocal.translationEdits == beforeUnchangedLocal.translationEdits &&
             editedLocal.translationLabel(for: en[1]).contains("tự động"),
             "An unchanged generated translation is not a learner edit")

let editedLocalReload = try JSONDecoder().decode(Lesson.self, from: JSONEncoder().encode(editedLocal))
precondition(editedLocalReload.translationEdits == editedLocal.translationEdits)
var editShelf = YouTubeShelf()
try editShelf.open(ytID)
editShelf.lessons[ytID] = sourceOnly
try editShelf.editTranslation(videoID: ytID, cue: en[1], expected: nil, text: "Chờ đến sáu giờ mười lăm sáng.")
try editShelf.applyDeviceTranslation(videoID: ytID, source: en, responses: responses)
let beforeUnchangedYouTube = editShelf.current!
try editShelf.editTranslation(videoID: ytID, cue: en[0], expected: vi[0].text, text: vi[0].text + " ")
precondition(editShelf.current == beforeUnchangedYouTube, "No-op YouTube correction must preserve provenance and progress")

let editReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(editShelf))
precondition(editReload.current?.translationText(for: en[1]) == "Chờ đến sáu giờ mười lăm sáng.")
precondition(editReload.current?.translationText(for: en[0]) == vi[0].text)
precondition(editReload.current?.position == sourceOnly.position && editReload.current?.saved == sourceOnly.saved)
print("Manual per-cue translation: partial, stale, echo, late full track, persistence passed")

// Arbitrary authored captions, no dictionary or translations fabricated.
precondition(WordTokens.terms(in: "Don't re-enter the sensor’s 7:05 reading; DON'T.") ==
             ["don't", "re-enter", "the", "sensor's", "reading"])
try editedLocal.setWordNote(cue: en[0], term: "router", expected: nil, meaning: "bộ định tuyến")
let savedRouter = editedLocal.wordNote(cue: en[0], term: "router")
precondition(savedRouter?.meaning == "bộ định tuyến")
do {
    try editedLocal.setWordNote(cue: en[0], term: "router", expected: nil, meaning: "stale")
    fatalError("Overwrote a newer word note")
} catch ImportError.staleTranslation {}
do {
    try editedLocal.setWordNote(cue: en[1], term: "router", expected: nil, meaning: "cross cue")
    fatalError("Saved a term outside its caption")
} catch ImportError.staleTranslation {}
let wordsReload = try JSONDecoder().decode(Lesson.self, from: JSONEncoder().encode(editedLocal))
precondition(wordsReload.wordNotes == editedLocal.wordNotes)
try editedLocal.setWordNote(cue: en[0], term: "router", expected: savedRouter, meaning: nil)
precondition(editedLocal.wordNotes?.isEmpty == true)
try editShelf.setWordNote(videoID: ytID, cue: en[0], term: "router", expected: nil, meaning: "")
let wordsShelfReload = try JSONDecoder().decode(YouTubeShelf.self, from: JSONEncoder().encode(editShelf))
precondition(wordsShelfReload.current?.wordNotes?.first?.term == "router")
precondition(wordsShelfReload.current?.wordNotes?.first?.meaning == "")
var notesOnlyReview = wordsShelfReload.current!
notesOnlyReview.saved = []
precondition(notesOnlyReview.hasSavedReview, "A saved word must be reviewable without a saved sentence")
notesOnlyReview.english = []
precondition(!notesOnlyReview.hasSavedReview, "Orphan notes cannot create an empty review route")
precondition(wordsShelfReload.current?.translationText(for: en[1]) == editReload.current?.translationText(for: en[1]))
try editShelf.open(separate.videoID)
do {
    try editShelf.setWordNote(videoID: ytID, cue: en[0], term: "router", expected: nil, meaning: "stale lesson")
    fatalError("Saved a word to an inactive video")
} catch ImportError.staleTranslation {}
print("Contextual word notebook: tokenization, stale/cross-cue rejection, save/remove, legacy-compatible reload passed")


// Original authored EN/VI examples: whitespace-only separators, BOM, VTT
// metadata/comments and styling, mixed SRT/VTT, and nontrivial vocabulary.
// These are caption import reference strings, not model translation results.
let publisherVTT = """
WEBVTT - authorized local lesson

NOTE editor comment with misleading timing
00:01.000 --> 00:02.000
This is not a cue.

STYLE
::cue { color: white; }

first-cue
00:00.000 --> 00:03.000 align:start position:10%
<v Narrator><i>Do not reset the switch before 7:05.</i></v>

second-cue
00:04.000 --> 00:07.500
<c.technical>The fiber is 2.5 meters long &amp; the loss is &lt; 3 dB.</c>
"""
let windowsVTT = "\u{FEFF}" + publisherVTT.replacingOccurrences(of: "\n\n", with: "\n \t\n").replacingOccurrences(of: "\n", with: "\r\n")
let published = try CaptionParser.parse(Data(windowsVTT.utf8))
let translatedSRT = try CaptionParser.parse(Data("1\n00:00:00,000 --> 00:00:03,000\nĐừng đặt lại bộ chuyển mạch trước 7 giờ 05.\n \t\n2\n00:00:04,000 --> 00:00:07,500\nSợi quang dài 2,5 mét và suy hao dưới 3 dB.\n".utf8))
precondition(published.map(\.text) == ["Do not reset the switch before 7:05.", "The fiber is 2.5 meters long & the loss is < 3 dB."])
precondition(published.map(\.id) == ["0", "1"] && CaptionParser.aligned(published, translatedSRT))
var publisherLesson = YouTubeLesson(videoID: "M7lc1UVf-VE")
try publisherLesson.attach(published, vietnamese: false, duration: 8)
try publisherLesson.attach(translatedSRT, vietnamese: true, duration: 8)
publisherLesson.saved.insert("1")
publisherLesson.position = 4.1
let publisherReload = try JSONDecoder().decode(YouTubeLesson.self, from: JSONEncoder().encode(publisherLesson))
precondition(publisherReload.active(at: publisherReload.position) == published[1])
precondition(publisherReload.translationText(for: published[1]) == translatedSRT[1].text && publisherReload.saved == ["1"])
for malformed in [
    "1\n00:00:00,000 --> 00:00:01,000\nFirst\n2\n00:00:01,000 --> 00:00:02,000\nSecond",
    "1\n00:00:00,000 --> 00:00:01,000\nFirst\n\nBad cue\nunparseable",
    "1\n00::01,000 --> 00:00:02,000\nBad time",
    "WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:900000\n\n00:00.000 --> 00:01.000\nWrong timeline",
    "WEBVTT\n\n00:00.000 --> 00:01.000\n<i></i>"
] {
    do { _ = try CaptionParser.parse(Data(malformed.utf8)); fatalError("Accepted incomplete or malformed caption file") }
    catch ImportError.invalidCaption {}
}
// SRT and VTT must retain meaningful punctuation and decimal commas in
// learner-supplied payloads; only timestamp delimiters differ.
let punctuatedSRT = try CaptionParser.parse(Data("1\n00:00:02,612 --> 00:00:11,742\nBefore noon, check 2,5 meters of cable.".utf8))
let punctuatedVTT = try CaptionParser.parse(Data("WEBVTT\n\n00:00:02.612 --> 00:00:11.742\nBefore noon, check 2,5 meters of cable.".utf8))
precondition(punctuatedSRT == punctuatedVTT && punctuatedVTT[0].text == "Before noon, check 2,5 meters of cable.")
let technicalArrow = try CaptionParser.parse(Data("1\n00:00:00,000 --> 00:00:01,000\nSwitch A --> Switch B".utf8))
precondition(technicalArrow[0].text == "Switch A --> Switch B")
print("Caption file import: VTT header/comments/style, spaced CRLF blocks, markup, mixed bilingual pairing, restore and malformed rejection passed")

// Shared title plus URL, without accepting ambiguous or disguised links.
do {
    let id = try YouTubeLink.sharedVideoID("Least privilege\nhttps://youtu.be/M7lc1UVf-VE?si=example")
    precondition(id == "M7lc1UVf-VE")
    for bad in ["https://youtu.be/M7lc1UVf-VE https://youtu.be/aaaaaaaaaaa", "Title https://evil.example/?x=https://youtu.be/M7lc1UVf-VE", "Title http://youtu.be/M7lc1UVf-VE"] {
        do { _ = try YouTubeLink.sharedVideoID(bad); fatalError("Accepted unsafe shared text") }
        catch YouTubeImportError.invalidLink { }
    }
} catch { fatalError("Shared link validation failed: \(error)") }


// Authored timestamp fixtures exercise grouping and rejection, not ASR accuracy.
let recognized = try SpeechCaptions.cues([
    RecognizedWord(text: "Do", start: 0.2, duration: 0.2),
    RecognizedWord(text: "not", start: 0.4, duration: 0.2),
    RecognizedWord(text: "restart.", start: 0.6, duration: 0.5),
    RecognizedWord(text: "Wait", start: 2.0, duration: 0.4),
    RecognizedWord(text: "here.", start: 2.4, duration: 0.4)
], mediaDuration: 3)
precondition(recognized.count == 2 && recognized[0].text == "Do not restart." && recognized[1].start == 2)
for invalid in [RecognizedWord(text: "bad", start: .nan, duration: 1),
                RecognizedWord(text: "bad", start: 1, duration: 0),
                RecognizedWord(text: "bad", start: 2, duration: 2)] {
    do { _ = try SpeechCaptions.cues([invalid], mediaDuration: 3); fatalError("Invalid speech timestamp accepted") }
    catch SpeechCaptionError.invalidTiming {}
}
do { _ = try SpeechCaptions.cues([RecognizedWord(text: "Hi", start: 0, duration: 1)], mediaDuration: 61); fatalError("Oversize speech accepted") }
catch SpeechCaptionError.invalidDuration {}
precondition(SpeechCaptionError.recognitionFailed.localizedDescription == "Không thể nhận dạng tiếng Anh trên thiết bị. Hãy thử lại hoặc nhập phụ đề SRT/VTT.")
// Real iPad simulator returned 1107 after consent and export. Contract-only
// cases below verify recovery text, not that the provider can transcribe.
for (domain, code, expected) in [
    ("kAFAssistantErrorDomain", 1107, "gián đoạn"),
    ("kAFAssistantErrorDomain", 1101, "gián đoạn"),
    ("kAFAssistantErrorDomain", 1110, "Không nhận được lời nói"),
    ("kAFAssistantErrorDomain", 1700, "chưa cấp quyền"),
    ("kLSRErrorDomain", 102, "chưa có dữ liệu"),
    ("kLSRErrorDomain", 201, "Cài đặt hệ thống"),
    ("unrelated", 1107, "Không thể nhận dạng")
] {
    let provider = NSError(domain: domain, code: code, userInfo: [NSLocalizedDescriptionKey: "PRIVATE_SOURCE_PATH"])
    let message = SpeechCaptionError.providerFailure(provider).localizedDescription
    precondition(message.contains(expected) && message.contains("SRT/VTT"))
    precondition(!message.contains(domain) && !message.contains("PRIVATE_SOURCE_PATH"))
}
print("Speech final-segment grouping / timing rejection and localized provider recovery passed (authored segments and simulated codes only)")

// Cancellation is user-controlled; late provider completion must not commit
// or clear a subsequent request (even when both requests use the same cues).
var translationAttempt = TranslationRequestGate()
precondition(!translationAttempt.isBusy)
let cancelledTranslation = translationAttempt.begin()!
precondition(translationAttempt.isBusy && translationAttempt.contains(cancelledTranslation))
precondition(translationAttempt.begin() == nil)
translationAttempt.cancel()
precondition(!translationAttempt.isBusy && !translationAttempt.contains(cancelledTranslation))
let retriedTranslation = translationAttempt.begin()!
precondition(retriedTranslation != cancelledTranslation)
precondition(!translationAttempt.finish(cancelledTranslation))
precondition(translationAttempt.isBusy && translationAttempt.contains(retriedTranslation))
precondition(translationAttempt.finish(retriedTranslation))
precondition(!translationAttempt.isBusy && !translationAttempt.finish(retriedTranslation))
print("Translation request cancel/retry: duplicate start, stale completion, successful finish passed (provider-independent state contract)")

// Authored learner tracks: the Vietnamese publisher split the first English
// cue at a sentence boundary. Preserve order and source IDs through reopen.
let regroupEN = [
    Cue(id: "speech-A", start: 0, end: 3, text: "Do not restart the router until 7:05."),
    Cue(id: "speech-B", start: 4, end: 6, text: "The cable is two meters long.")
]
let regroupVI = try CaptionParser.parse(Data("WEBVTT\n\n00:00.000 --> 00:01.500\nĐừng khởi động lại bộ định tuyến\n\n00:01.500 --> 00:03.000\ntrước 7 giờ 05.\n\n00:04.000 --> 00:06.000\nSợi cáp dài hai mét.\n".utf8))
let regrouped = try ProvidedCaptionTrack.matching(source: regroupEN, target: regroupVI)
precondition(regrouped.map(\.id) == ["speech-A", "speech-B"])
precondition(regrouped[0].text == "Đừng khởi động lại bộ định tuyến trước 7 giờ 05.")
precondition(regrouped[0].start == 0 && regrouped[0].end == 3)
let renumberedTarget = regrouped.enumerated().map { index, cue in
    Cue(id: "file-" + String(index), start: cue.start, end: cue.end, text: cue.text)
}
let regroupOneToOne = try ProvidedCaptionTrack.matching(source: regroupEN, target: renumberedTarget)
precondition(regroupOneToOne == regrouped)
var regroupLesson = YouTubeLesson(videoID: ytID)
try regroupLesson.attach(regroupEN, vietnamese: false, duration: 6)
regroupLesson.saved = ["speech-A"]
regroupLesson.position = 1.5
try regroupLesson.attach(regroupVI, vietnamese: true, duration: 6)
let regroupReload = try JSONDecoder().decode(YouTubeLesson.self, from: JSONEncoder().encode(regroupLesson))
precondition(regroupReload.saved == ["speech-A"] && regroupReload.position == 1.5)
precondition(regroupReload.translationText(for: regroupEN[0]) == regrouped[0].text)
precondition(regroupReload.active(at: 4.5) == regroupEN[1])
for invalid in [
    Array(regroupVI.dropLast()),
    [regroupVI[0], Cue(id: "gap", start: 1.8, end: 3, text: "trước 7 giờ 05."), regroupVI[2]],
    [regroupVI[0], Cue(id: "overlap", start: 1.4, end: 3, text: "trước 7 giờ 05."), regroupVI[2]],
    [regroupVI[0], Cue(id: "crossing", start: 1.5, end: 4.5, text: "trước 7 giờ 05."), regroupVI[2]],
    regroupVI + [Cue(id: "extra", start: 7, end: 8, text: "Không khớp.")],
    [regroupVI[1], regroupVI[0], regroupVI[2]]
] {
    var untouched = YouTubeLesson(videoID: ytID)
    try untouched.attach(regroupEN, vietnamese: false, duration: nil)
    untouched.saved = ["speech-A"]
    let before = untouched
    do { try untouched.attach(invalid, vietnamese: true, duration: nil); fatalError("Ambiguous caption partition accepted") }
    catch ImportError.misaligned {}
    precondition(untouched == before)
}
print("Provided caption regrouping: exact split, source IDs, durable bookmark/position and ambiguous rejection passed")
var localPendingSeek = PlaybackSeekQueue()
let earlySeek = PlaybackSeekIntent(generation: 1, seconds: 0, autoplay: false, persistOnArrival: false)
let selectedSeek = PlaybackSeekIntent(generation: 2, seconds: 3.12, autoplay: false, persistOnArrival: true)
localPendingSeek.replace(earlySeek)
precondition(localPendingSeek.takeIfReady(false, generation: 1) == nil)
localPendingSeek.replace(selectedSeek)
precondition(localPendingSeek.takeIfReady(true, generation: 1) == nil)
precondition(localPendingSeek.takeIfReady(false, generation: 2) == nil)
precondition(localPendingSeek.takeIfReady(true, generation: 2) == selectedSeek)
precondition(localPendingSeek.takeIfReady(true, generation: 2) == nil)
localPendingSeek.replace(earlySeek)
localPendingSeek.clear()
precondition(localPendingSeek.takeIfReady(true, generation: 1) == nil)
print("Local playback seek readiness, supersession and invalidation passed")

// Avoid repeated accessibility observations after the target becomes hittable.
for (budget, observations, expectedOutcome, expectedSwipes) in [
    (0, [true], true, 0),
    (0, [false], false, 0),
    (2, [true], true, 0),
    (2, [false, true], true, 1),
    (2, [false, false, true], true, 2),
    (2, [false, false, false], false, 2),
] {
    var queries = 0
    var swipes = 0
    let reached = boundedReveal(maxSwipes: budget, isHittable: {
        precondition(queries < observations.count, "Unexpected extra accessibility observation")
        defer { queries += 1 }
        return observations[queries]
    }, swipe: { swipes += 1 })
    precondition(reached == expectedOutcome && swipes == expectedSwipes && queries == observations.count)
}
print("Bounded reveal: stop at success, retain final query and exhausted-budget failure")
