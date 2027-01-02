import XCTest
import UIKit
import AVFoundation
import Translation
import Speech
import WebKit
import Combine
@testable import LinguaFlow

final class NativeLessonTests: XCTestCase {
    @MainActor
    func testCaptionSystemPasteProviderDeliversExactTextToOriginalDraftCallback() async {
        let target = CaptionPasteTarget()
        let timedText = "1\n00:00:01,000 --> 00:00:03,000\nKeep the original draft."
        let provider = NSItemProvider(object: timedText as NSString)
        XCTAssertTrue(target.canPaste([provider]))
        XCTAssertFalse(target.canPaste([]))
        XCTAssertFalse(target.canPaste([provider, provider]))
        let loaded = expectation(description: "system provider delivers original text")
        target.receive = { values in
            XCTAssertEqual(values, [timedText])
            loaded.fulfill()
        }
        var began = false
        target.begin = { began = true }
        target.paste(itemProviders: [provider])
        XCTAssertTrue(began, "Real provider load must signal pending state before delivery")
        XCTAssertTrue(target.hasPendingPaste)
        target.receive = { _ in XCTFail("Late provider result must not use a newer draft callback") }
        target.paste(itemProviders: [provider]) // Duplicate before the main-queue delivery.
        target.acceptsNewPaste = false // A pending-state view update must not cancel delivery.
        await fulfillment(of: [loaded], timeout: 5)
        XCTAssertFalse(target.hasPendingPaste)
        target.acceptsNewPaste = true
        var rejected = false
        target.receive = { values in
            XCTAssertTrue(values.isEmpty)
            rejected = true
        }
        target.paste(itemProviders: [provider, provider])
        XCTAssertTrue(rejected)
    }

    @MainActor
    func testCaptionSystemPasteCancellationAndImmediateRetryCannotUseOldCallback() async {
        let target = CaptionPasteTarget()
        let oldText = "1\n00:00:01,000 --> 00:00:02,000\nDo not save this draft."
        let newText = "1\n00:00:02,000 --> 00:00:04,000\nThe next draft stays."
        let stale = expectation(description: "cancelled draft cannot be delivered")
        stale.isInverted = true
        target.receive = { _ in stale.fulfill() }
        target.paste(itemProviders: [NSItemProvider(object: oldText as NSString)])
        XCTAssertTrue(target.hasPendingPaste)
        target.cancelPendingPaste()
        XCTAssertFalse(target.hasPendingPaste)

        let current = expectation(description: "new provider delivers only current draft")
        target.receive = { values in
            XCTAssertEqual(values, [newText])
            current.fulfill()
        }
        target.paste(itemProviders: [NSItemProvider(object: newText as NSString)])
        await fulfillment(of: [current, stale], timeout: 5)
        XCTAssertFalse(target.hasPendingPaste)
    }

    @MainActor
    func testYouTubeRetryInvalidatesOldWebViewAndIgnoresLateTermination() {
        let controller = YouTubePlayerController()
        let original = WKWebView()
        controller.attach(original)
        XCTAssertFalse(controller.prepareRetry(), "A healthy/loading player must not be replaced")
        controller.webViewWebContentProcessDidTerminate(original)
        XCTAssertTrue(controller.canRetry)
        XCTAssertTrue(controller.prepareRetry())
        XCTAssertNil(controller.webView)
        XCTAssertNil(controller.loadedID)
        XCTAssertNil(controller.sample)
        XCTAssertFalse(controller.ready)
        XCTAssertNil(controller.message)
        let replacement = WKWebView()
        controller.attach(replacement)
        controller.webViewWebContentProcessDidTerminate(original)
        XCTAssertNil(controller.message, "Late termination from old player must not corrupt retry")
        XCTAssertFalse(controller.canRetry)
        controller.webViewWebContentProcessDidTerminate(replacement)
        XCTAssertTrue(controller.canRetry, "Current player failure remains recoverable")
    }

    @MainActor
    func testYouTubeCommandFailureIdentityAndCloseRecovery() {
        let controller = YouTubePlayerController()
        let web = WKWebView()
        controller.attach(web)
        XCTAssertNil(controller.commandFailure)
        controller.recordCommandFailure()
        let first = controller.commandFailure
        XCTAssertNotNil(first)
        XCTAssertNil(controller.sample)
        XCTAssertNil(controller.rateInfo)
        XCTAssertNil(controller.message, "Command failure is separate from fatal player readiness")
        controller.recordCommandFailure()
        XCTAssertNotEqual(controller.commandFailure, first, "Repeated failures must notify the study view")
        controller.closePlayer()
        XCTAssertNil(controller.commandFailure)
        XCTAssertNil(controller.webView)
    }

    @MainActor
    func testYouTubeCloseInvalidatesPlayerBeforeOfflineReview() {
        let controller = YouTubePlayerController()
        let old = WKWebView()
        controller.attach(old)
        controller.webViewWebContentProcessDidTerminate(old)
        XCTAssertTrue(controller.canRetry)
        controller.closePlayer()
        XCTAssertNil(controller.webView)
        XCTAssertNil(controller.loadedID)
        XCTAssertNil(controller.sample)
        XCTAssertNil(controller.rateInfo)
        XCTAssertNil(controller.message)
        XCTAssertFalse(controller.ready)
        XCTAssertFalse(controller.canRetry)
        controller.webViewWebContentProcessDidTerminate(old)
        XCTAssertNil(controller.message, "An offline review must not inherit a late player error")
        let resumed = WKWebView()
        controller.attach(resumed)
        controller.webViewWebContentProcessDidTerminate(old)
        XCTAssertNil(controller.message)
        controller.webViewWebContentProcessDidTerminate(resumed)
        XCTAssertTrue(controller.canRetry)
    }

    @MainActor
    func testMissingLocalMediaRetainsProgressAndRetriesActualPlayback() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        let bundle = Bundle(for: Self.self)
        let media = try XCTUnwrap(bundle.url(forResource: "original", withExtension: "wav", subdirectory: "GeneratedFixture"))
        let en = try CaptionParser.parse(Data(contentsOf: XCTUnwrap(bundle.url(forResource: "en", withExtension: "srt", subdirectory: "GeneratedFixture"))))
        let vi = try CaptionParser.parse(Data(contentsOf: XCTUnwrap(bundle.url(forResource: "vi", withExtension: "srt", subdirectory: "GeneratedFixture"))))
        let name = "temporarily-missing.wav"
        let saved = Lesson(mediaName: name, title: "Recover local media", english: en, vietnamese: vi,
                           position: en[1].start + 0.2, saved: Set([en[1].id]))
        let data = try JSONEncoder().encode(saved)
        let record = root.appendingPathComponent("lesson.json")
        try data.write(to: record)
        try data.write(to: root.appendingPathComponent(name + ".json"))
        let model = StudyModel(root: root)
        XCTAssertNotNil(model.playbackIssue)
        XCTAssertFalse(model.seeking)
        XCTAssertNil(model.player.currentItem)
        model.tick(0)
        model.seek(en[0])
        model.pauseAndPersist()
        let preserved = try JSONDecoder().decode(Lesson.self, from: Data(contentsOf: record))
        XCTAssertEqual(preserved.position, saved.position)
        XCTAssertEqual(preserved.saved, saved.saved)
        XCTAssertEqual(preserved.vietnamese, vi)
        // Restore the original generated file in this disposable test root.
        try FileManager.default.copyItem(at: media, to: root.appendingPathComponent(name))
        model.retryPlayback()
        try await waitUntil("restored media and seek") {
            model.playbackIssue == nil && !model.seeking && model.player.currentItem?.status == .readyToPlay &&
                abs(model.player.currentTime().seconds - saved.position) < 0.35
        }
        model.seek(en[1])
        try await waitUntil("actual restored playback follows second cue") {
            model.active == en[1].id && model.player.currentTime().seconds > en[1].start + 0.1 && model.player.rate > 0
        }
        model.pauseAndPersist()
        XCTAssertEqual(model.lesson?.saved, saved.saved)
        XCTAssertEqual(model.lesson?.vietnamese, vi)
    }

    @MainActor
    func testLocalAudioDecoderInspectsRealFramesAndRejectsDisguisedText() async throws {
        let bundle = Bundle(for: Self.self)
        let media = try XCTUnwrap(bundle.url(forResource: "original", withExtension: "wav", subdirectory: "GeneratedFixture"))
        let decoded = try await inspectImportedMedia(media)
        let expected = try await AVURLAsset(url: media).load(.duration).seconds
        XCTAssertEqual(decoded, expected, accuracy: 0.02)
        let invalid = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".wav")
        defer { try? FileManager.default.removeItem(at: invalid) }
        try Data("Not an audio container".utf8).write(to: invalid)
        do {
            _ = try await inspectImportedMedia(invalid)
            XCTFail("A .wav extension must not stand in for actual decodable audio")
        } catch ImportError.invalidMedia {}
    }

    @MainActor
    func testSpeechExportTimeoutCancelsAndCleansLateResult() async throws {
        var cancelled = 0
        var cleaned = 0
        try await SpeechAudioExportDeadline().run(nanoseconds: 1_000_000_000,
            cancel: { cancelled += 1 }, cleanupLate: { cleaned += 1 },
            start: { $0(.success(())) })
        XCTAssertEqual(cancelled, 0)
        XCTAssertEqual(cleaned, 0)
        var late: ((Result<Void, Error>) -> Void)?
        do {
            try await SpeechAudioExportDeadline().run(nanoseconds: 100_000_000,
                cancel: { cancelled += 1 }, cleanupLate: { cleaned += 1 },
                start: { late = $0 })
            XCTFail("Export must not block the learner indefinitely")
        } catch SpeechCaptionError.audioPreparationTimedOut {}
        XCTAssertEqual(cancelled, 1)
        XCTAssertEqual(cleaned, 0)
        let callback = try XCTUnwrap(late)
        callback(.success(()))
        try await waitUntil("late temporary export cleaned") { cleaned == 1 }
        XCTAssertEqual(cancelled, 1)
    }

    @MainActor
    func testMediaInspectionReturnsOrTimesOutIgnoringLateResult() async throws {
        var cancellations = 0
        let value = try await MediaInspectionDeadline().inspect(nanoseconds: 1_000_000_000,
            cancel: { cancellations += 1 }, operation: { 12.5 })
        XCTAssertEqual(value, 12.5)
        XCTAssertEqual(cancellations, 0)
        var late: CheckedContinuation<Double, Never>?
        do {
            _ = try await MediaInspectionDeadline().inspect(nanoseconds: 100_000_000,
                cancel: { cancellations += 1 }, operation: {
                    await withCheckedContinuation { late = $0 }
                })
            XCTFail("An unresponsive metadata load must time out")
        } catch ImportError.mediaInspectionTimedOut {}
        XCTAssertEqual(cancellations, 1)
        let callback = try XCTUnwrap(late)
        callback.resume(returning: 99)
        await Task.yield()
        XCTAssertEqual(cancellations, 1)
    }

    @MainActor
    func testSpeechAuthorizationReturnsOrTimesOutWithoutDoubleResume() async throws {
        // Existing denial must not request permission again.
        let denied = try await SpeechAuthorizationDeadline().request(current: .denied) { _ in
            XCTFail("Known denial must not initiate another system request")
        }
        XCTAssertEqual(denied, .denied)
        let approved = try await SpeechAuthorizationDeadline().request(current: .notDetermined, nanoseconds: 1_000_000_000) { callback in
            callback(.authorized)
        }
        XCTAssertEqual(approved, .authorized)
        let deadline = SpeechAuthorizationDeadline()
        var late: ((SFSpeechRecognizerAuthorizationStatus) -> Void)?
        do {
            _ = try await deadline.request(current: .notDetermined, nanoseconds: 20_000_000) { callback in late = callback }
            XCTFail("Missing permission callback must not hang")
        } catch SpeechCaptionError.authorizationTimedOut {}
        // A system callback delivered after timeout cannot resurrect the request.
        late?(.authorized)
        late?(.denied)
        await Task.yield()
    }

    @MainActor
    func testBundledStarterPlaysAndReopensWithoutDuplicate() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let model = StudyModel(root: root)
        XCTAssertNil(model.lesson)
        try await model.openStarterLesson()
        let starter = try XCTUnwrap(model.lesson)
        XCTAssertEqual(starter.mediaName, StudyModel.starterMediaName)
        XCTAssertEqual(starter.translationSource, "bundled-authored")
        XCTAssertEqual(starter.english.count, 3)
        XCTAssertEqual(starter.vietnamese.count, 3)
        XCTAssertEqual(starter.english[1].text, "If someone only reads reports, give them read access, not admin access.")
        XCTAssertEqual(starter.translationText(for: starter.english[1]), "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.")
        XCTAssertEqual(model.library.count, 1)
        XCTAssertFalse(FileManager.default.fileExists(atPath: root.appendingPathComponent(starter.mediaName).path))
        try await waitUntil("bundled video ready") { model.player.currentItem?.status == .readyToPlay && !model.seeking }
        let duration = try XCTUnwrap(model.player.currentItem).duration.seconds
        XCTAssertGreaterThanOrEqual(duration, 15)
        XCTAssertLessThanOrEqual(duration, 25)
        XCTAssertTrue(starter.english.allSatisfy { $0.end <= duration + 0.25 })
        XCTAssertTrue(starter.vietnamese.allSatisfy { $0.end <= duration + 0.25 })
        let cue = starter.english[1]
        model.study(cue)
        try await waitUntil("paused second cue follows real media") {
            !model.seeking && model.active == cue.id && model.player.rate == 0
        }
        let studyPosition = model.player.currentTime().seconds
        XCTAssertEqual(studyPosition, cue.pausedStudyPosition, accuracy: 0.04)
        try await Task.sleep(nanoseconds: 600_000_000)
        XCTAssertEqual(model.player.currentTime().seconds, studyPosition, accuracy: 0.05)
        XCTAssertEqual(model.active, cue.id, "A delayed periodic callback must not clear the paused caption")
        XCTAssertEqual(model.lesson?.translationText(for: cue), starter.vietnamese[1].text)
        XCTAssertNil(model.loop)
        model.rate = 1.5
        model.seek(cue, repeatCue: true)
        try await waitUntil("second authored cue follows video") { model.active == cue.id && model.player.currentTime().seconds > cue.start + 0.1 && model.player.rate > 0 }
        try await waitUntil("second cue reaches end") { model.player.currentTime().seconds >= cue.end - 0.5 }
        try await waitUntil("second cue repeats") { model.player.currentTime().seconds < cue.start + 0.8 && model.player.rate > 0 }
        try model.setWordNote(mediaName: starter.mediaName, cue: cue, term: "access", expected: nil, meaning: "quyền truy cập")
        // Supersede rapid requests while the periodic observer may still
        // have a queued notification from the previous loop or cue.
        model.seek(starter.english[0], repeatCue: true)
        model.study(starter.english[2])
        model.study(cue)
        try await waitUntil("study cancels active looping playback") {
            !model.seeking && model.active == cue.id && model.player.rate == 0 && model.loop == nil
        }
        try await Task.sleep(nanoseconds: 600_000_000)
        XCTAssertEqual(model.active, cue.id)
        XCTAssertEqual(model.player.currentTime().seconds, cue.pausedStudyPosition, accuracy: 0.04)
        let reopened = StudyModel(root: root)
        try await reopened.openStarterLesson()
        XCTAssertEqual(reopened.library.count, 1)
        XCTAssertEqual(reopened.lesson?.wordNote(cue: cue, term: "access")?.meaning, "quyền truy cập")
        XCTAssertEqual(reopened.lesson?.mediaName, starter.mediaName)
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: root.path).filter { $0.hasSuffix(".json") }.count, 2)
        try await waitUntil("bundled video restored") {
            reopened.player.currentItem?.status == .readyToPlay && !reopened.seeking &&
                reopened.active == cue.id && reopened.player.rate == 0
        }
        XCTAssertEqual(reopened.player.currentTime().seconds, cue.pausedStudyPosition, accuracy: 0.04)
        print("NATIVE_OFFLINE_STARTER actual duration=\(duration) saved word and stable library verified")
    }

    @MainActor
    func testOriginalSpeechImportPlaybackRepeatRestoreAndLibrary() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let bundle = Bundle(for: Self.self)
        let media = try XCTUnwrap(bundle.url(forResource: "original", withExtension: "wav", subdirectory: "GeneratedFixture"))
        let enFile = try XCTUnwrap(bundle.url(forResource: "en", withExtension: "srt", subdirectory: "GeneratedFixture"))
        let viFile = try XCTUnwrap(bundle.url(forResource: "vi", withExtension: "srt", subdirectory: "GeneratedFixture"))
        let en = try CaptionParser.parse(Data(contentsOf: enFile))
        let vi = try CaptionParser.parse(Data(contentsOf: viFile))
        XCTAssertEqual(en.map(\.text), ["Do not disconnect the sensor before noon.", "The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off."])
        XCTAssertEqual(vi.map(\.text), ["Không ngắt kết nối cảm biến trước buổi trưa.", "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt."])
        let model = StudyModel(root: root)
        try await model.importLesson(media: media, title: "Original speech", english: en, vietnamese: vi)
        let first = try XCTUnwrap(model.lesson)
        XCTAssertTrue(FileManager.default.fileExists(atPath: root.appendingPathComponent(first.mediaName).path))
        try await waitUntil("media ready") { model.player.currentItem?.status == .readyToPlay && !model.seeking }
        model.study(en[1])
        try await waitUntil("paused second cue before repeated samples") {
            !model.seeking && model.active == en[1].id && model.player.rate == 0
        }
        var redundantActiveUpdates = 0
        let activeSubscription = model.$active.dropFirst().sink { _ in redundantActiveUpdates += 1 }
        let pausedSample = model.player.currentTime().seconds
        model.tick(pausedSample)
        model.tick(pausedSample)
        XCTAssertEqual(redundantActiveUpdates, 0, "Unchanged clock samples must not republish the active caption")
        activeSubscription.cancel()
        model.rate = 1.5
        model.seek(en[1])
        try await waitUntil("second caption follows actual playback") {
            model.active == en[1].id && model.player.currentTime().seconds > en[1].start + 0.1 && model.player.rate > 0
        }
        let played = model.player.currentTime().seconds
        XCTAssertEqual(model.player.rate, 1.5, accuracy: 0.01)
        try await waitUntil("play control reflects actual AVPlayer rate") { model.playing }
        model.save(en[1])
        model.pauseAndPersist()
        try await waitUntil("pause control reflects actual AVPlayer rate") { !model.playing }
        let paused = model.player.currentTime().seconds
        XCTAssertGreaterThanOrEqual(paused, played - 0.05)
        let reopened = StudyModel(root: root)
        try await waitUntil("restored actual time") {
            reopened.player.currentItem?.status == .readyToPlay && !reopened.seeking &&
                abs(reopened.player.currentTime().seconds - paused) < 0.35
        }
        XCTAssertEqual(reopened.lesson?.saved, Set([en[1].id]))
        XCTAssertEqual(reopened.lesson?.vietnamese, vi)
        XCTAssertEqual(reopened.player.rate, 0)
        XCTAssertFalse(reopened.playing)
        reopened.setPlaybackRate(0.5)
        XCTAssertEqual(reopened.rate, 0.5)
        XCTAssertEqual(reopened.player.rate, 0, "Selecting a learning speed while paused must not start audio")
        reopened.setPlaybackRate(0)
        XCTAssertEqual(reopened.rate, 0.5, "Invalid speed must not change the selected preference")
        reopened.seek(en[0], repeatCue: true)
        try await waitUntil("half-speed real audio and synchronized first cue") {
            reopened.active == en[0].id && reopened.player.currentTime().seconds > en[0].start + 0.1 &&
                abs(reopened.player.rate - 0.5) < 0.01
        }
        reopened.setPlaybackRate(1.5)
        XCTAssertEqual(reopened.player.rate, 1.5, accuracy: 0.01)
        try await waitUntil("first playback near end") {
            reopened.player.currentTime().seconds >= en[0].end - 0.45 && reopened.active == en[0].id
        }
        try await waitUntil("repeat returns to start") {
            reopened.player.currentTime().seconds < en[0].start + 0.8 && reopened.player.rate > 0
        }
        reopened.pauseAndPersist()
        try await waitUntil("repeat pause reflects actual AVPlayer rate") { !reopened.playing }
        // AVKit's own transport controls change AVPlayer directly.
        reopened.player.rate = 0.75
        try await waitUntil("external play action updates control") { reopened.playing }
        reopened.player.pause()
        try await waitUntil("external pause action updates control") { !reopened.playing }
        // Invalid caption and invalid media must not replace the saved library.
        do {
            try await reopened.importLesson(media: media, title: "Bad pair", english: en, vietnamese: [vi[0]])
            XCTFail("Invalid pair accepted")
        } catch ImportError.misaligned {}
        do {
            try await reopened.importLesson(media: enFile, title: "Not playable", english: en, vietnamese: vi)
            XCTFail("Invalid media accepted")
        } catch ImportError.invalidMedia {}
        XCTAssertEqual(reopened.lesson?.mediaName, first.mediaName)
        // Actual generated speech, different legal caption format: VTT header,
        // editor NOTE containing an arrow, whitespace separators and voice tag.
        let sourceSRT = try String(contentsOf: enFile, encoding: .utf8)
        let sourceVTT = "WEBVTT - Original speech\n\nNOTE timing comment\n00:00.000 --> 00:01.000\nNot a cue\n\n" +
            sourceSRT.replacingOccurrences(
                of: #"(?m)^(\d{2}:\d{2}:\d{2}),(\d{3}) --> (\d{2}:\d{2}:\d{2}),(\d{3})$"#,
                with: "$1.$2 --> $3.$4", options: .regularExpression)
                .replacingOccurrences(of: en[0].text, with: "<v Narrator><i>" + en[0].text + "</i></v>")
                .replacingOccurrences(of: "\n\n", with: "\n \t\n")
        let vttCues = try CaptionParser.parse(Data(sourceVTT.utf8))
        XCTAssertEqual(vttCues, en)
        try await reopened.importLesson(media: media, title: "Another lesson", english: vttCues, vietnamese: vi)
        XCTAssertEqual(reopened.library.count, 2)
        try await waitUntil("VTT media ready") { reopened.player.currentItem?.status == .readyToPlay && !reopened.seeking }
        reopened.seek(vttCues[1])
        try await waitUntil("VTT second cue follows actual media") { reopened.active == vttCues[1].id && reopened.player.rate > 0 }
        XCTAssertEqual(reopened.lesson?.translationText(for: vttCues[1]), vi[1].text)
        reopened.pauseAndPersist()
        XCTAssertTrue(reopened.lesson?.saved.isEmpty == true)
        let archived = try XCTUnwrap(reopened.library.first { $0.mediaName == first.mediaName })
        reopened.switchLesson(archived)
        XCTAssertEqual(reopened.lesson?.saved, Set([en[1].id]))
        print("NATIVE_LEARNER_FLOW actual played=\(played) restored=\(paused) saved=\(en[1].id) library=\(reopened.library.count)")
    }

    @MainActor
    func testLocalSpeechCapabilityAndGeneratedCaptionProvenance() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let media = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "original", withExtension: "wav", subdirectory: "GeneratedFixture"))
        let model = StudyModel(root: root)
        let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
        // CI grants Speech Recognition only in the disposable simulator for
        // the original fixture. The actual production API still checks local
        // capability and authorization; no cloud recognition fallback.
        if recognizer?.supportsOnDeviceRecognition == true, recognizer?.isAvailable == true,
           SFSpeechRecognizer.authorizationStatus() == .authorized {
            let actualRoot = root.appendingPathComponent("actual-recognition", isDirectory: true)
            let actualModel = StudyModel(root: actualRoot)
            let actual = try await actualModel.generateEnglish(media: media)
            print("NATIVE_ASR_ACTUAL", actual.map { "\($0.start)-\($0.end) \($0.text)" })
            XCTAssertFalse(actual.isEmpty)
            let recognized = actual.map(\.text).joined(separator: " ").lowercased()
            // This synthetic speech includes a negation and a measured quantity;
            // do not count a nonempty but unrelated transcript as success.
            XCTAssertTrue(recognized.contains("not") || recognized.contains("don't") || recognized.contains("don’t"), recognized)
            XCTAssertTrue(recognized.contains("sensor"), recognized)
            XCTAssertTrue(recognized.contains("meter") || recognized.contains("metre"), recognized)
            XCTAssertTrue(recognized.contains("two") || recognized.contains("2"), recognized)
            // Exercise the actual generated source through AVPlayer and storage;
            // never substitute prepared captions for the recognizer's result.
            try await actualModel.importLesson(media: media, title: "Recognized original speech",
                                               english: actual, vietnamese: [], englishSource: "apple-on-device-speech")
            let cue = try XCTUnwrap(actual.last)
            actualModel.study(cue)
            try await waitUntil("recognized cue follows playback") {
                !actualModel.seeking && actualModel.active == cue.id && actualModel.player.rate == 0
            }
            actualModel.save(cue)
            let actualReopened = StudyModel(root: actualRoot)
            XCTAssertEqual(actualReopened.lesson?.english, actual)
            XCTAssertEqual(actualReopened.lesson?.englishSource, "apple-on-device-speech")
            XCTAssertEqual(actualReopened.lesson?.saved, Set([cue.id]))
            XCTAssertTrue(actualReopened.lesson?.vietnamese.isEmpty == true)
            print("NATIVE_ASR_LEARNING_FLOW verified actual generated captions and reload (source only)")
        } else {
            print("NATIVE_ASR_NOT_VERIFIED local=\(recognizer?.supportsOnDeviceRecognition ?? false) auth=\(SFSpeechRecognizer.authorizationStatus().rawValue)")
        }
        let fixture = try SpeechCaptions.cues([RecognizedWord(text: "Do not disconnect.", start: 0.1, duration: 1)], mediaDuration: 3)
        try await model.importLesson(media: media, title: "Generated provenance fixture", english: fixture,
                                     vietnamese: [], englishSource: "apple-on-device-speech")
        let restored = StudyModel(root: root)
        XCTAssertEqual(restored.lesson?.english, fixture)
        XCTAssertEqual(restored.lesson?.englishSource, "apple-on-device-speech")
        XCTAssertTrue(restored.lesson?.vietnamese.isEmpty == true)
        XCTAssertFalse(restored.importing)
        let saved = try XCTUnwrap(restored.lesson)
        // No network call or speech authorization is needed for this failure.
        do {
            _ = try await restored.generateEnglish(media: URL(string: "https://example.invalid/clip.mp4")!)
            XCTFail("Remote media must be rejected before ASR")
        } catch ImportError.invalidMedia {}
        XCTAssertFalse(restored.importing)
        XCTAssertEqual(restored.lesson?.mediaName, saved.mediaName)
        XCTAssertEqual(restored.lesson?.english, saved.english)
        XCTAssertEqual(restored.library.count, 1)
        let reopened = StudyModel(root: root)
        XCTAssertEqual(reopened.lesson?.english, saved.english)
    }

    @MainActor
    func testEnglishOnlyLessonCanGainTranslationWithoutLosingProgress() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let bundle = Bundle(for: Self.self)
        let media = try XCTUnwrap(bundle.url(forResource: "original", withExtension: "wav", subdirectory: "GeneratedFixture"))
        let en = try CaptionParser.parse(Data(contentsOf: XCTUnwrap(bundle.url(forResource: "en", withExtension: "srt", subdirectory: "GeneratedFixture"))))
        let vi = try CaptionParser.parse(Data(contentsOf: XCTUnwrap(bundle.url(forResource: "vi", withExtension: "srt", subdirectory: "GeneratedFixture"))))
        let model = StudyModel(root: root)
        try await model.importLesson(media: media, title: "English first", english: en, vietnamese: [])
        let name = try XCTUnwrap(model.lesson?.mediaName)
        model.save(en[1])
        try await waitUntil("English-only playback ready") { !model.seeking && model.player.currentItem?.status == .readyToPlay }
        model.seek(en[1])
        try await waitUntil("English-only playback follows cue") { model.active == en[1].id && model.player.rate > 0 }
        model.pauseAndPersist()
        XCTAssertThrowsError(try model.addDeviceTranslation(mediaName: "stale", source: en, responses: []))
        XCTAssertThrowsError(try model.addDeviceTranslation(mediaName: name, source: en, responses: [(en[0].id, en[0].text), (en[1].id, vi[1].text)]))
        XCTAssertThrowsError(try model.addProvidedTranslation(mediaName: name, cues: [vi[0]]))
        XCTAssertTrue(model.lesson?.vietnamese.isEmpty == true)
        XCTAssertEqual(model.lesson?.saved, Set([en[1].id]))
        // Fixture ONLY: authored translations used to test response ordering and persistence.
        // A source-only learner can supply one meaning; later paired results must
        // not overwrite it or alter the other cue and progress.
        let correction = "Cáp này dài chính xác 2 mét."
        try model.editTranslation(mediaName: name, cue: en[1], expected: nil, text: correction)
        XCTAssertEqual(model.lesson?.translationText(for: en[1]), correction)
        XCTAssertNil(model.lesson?.translationText(for: en[0]))
        XCTAssertThrowsError(try model.editTranslation(mediaName: name, cue: en[1], expected: nil, text: "Stale edit"))
        try model.setWordNote(mediaName: name, cue: en[1], term: "cable", expected: nil, meaning: "dây cáp")
        XCTAssertThrowsError(try model.setWordNote(mediaName: name, cue: en[0], term: "cable", expected: nil, meaning: "wrong cue"))
        try model.addDeviceTranslation(mediaName: name, source: en, responses: [(en[1].id, vi[1].text), (en[0].id, vi[0].text)])
        let reopened = StudyModel(root: root)
        XCTAssertEqual(reopened.lesson?.vietnamese, vi)
        XCTAssertEqual(reopened.lesson?.translationSource, "apple-device")
        XCTAssertEqual(reopened.lesson?.translationText(for: en[1]), correction)
        XCTAssertEqual(reopened.lesson?.wordNote(cue: en[1], term: "cable")?.meaning, "dây cáp")
        XCTAssertEqual(reopened.lesson?.translationText(for: en[0]), vi[0].text)
        XCTAssertTrue(reopened.lesson?.translationLabel(for: en[1]).contains("do bạn chỉnh") == true)
        XCTAssertEqual(reopened.lesson?.saved, Set([en[1].id]))
        XCTAssertEqual(reopened.lesson?.mediaName, name)
        XCTAssertEqual(reopened.library.count, 1)
        XCTAssertThrowsError(try reopened.addProvidedTranslation(mediaName: name, cues: vi))
        try await reopened.importLesson(media: media, title: "Manual fallback", english: en, vietnamese: [])
        let manualName = try XCTUnwrap(reopened.lesson?.mediaName)
        // Real imported media, authored split target captions. The first
        // translation is supplied as two contiguous timed fragments.
        let pieces = vi[0].text.split(separator: " ", maxSplits: 1)
        XCTAssertEqual(pieces.count, 2)
        let splitAt = (en[0].start + en[0].end) / 2
        let splitTrack = [
            Cue(id: "provided-A", start: en[0].start, end: splitAt, text: String(pieces[0])),
            Cue(id: "provided-B", start: splitAt, end: en[0].end, text: String(pieces[1]))
        ] + Array(vi.dropFirst())
        reopened.save(en[0])
        // The in-lesson paste destination must remain bound to the current
        // English track. A mismatched pasted track is not stored.
        let pasteRequest = LocalDocumentRequest(target: .lessonVietnamese(mediaName: manualName, source: en))
        XCTAssertTrue(pasteRequest.matches(draft: nil, source: [], lesson: reopened.lesson))
        let invalidPaste = try CaptionParser.parse(Data("1\n00:00:50,000 --> 00:00:51,000\nBản dịch lệch mốc.".utf8))
        XCTAssertThrowsError(try reopened.addProvidedTranslation(mediaName: manualName, cues: invalidPaste))
        XCTAssertTrue(pasteRequest.matches(draft: nil, source: [], lesson: reopened.lesson))
        XCTAssertEqual(reopened.lesson?.saved, Set([en[0].id]))
        // Parse the actual text supplied by the learner, not model output.
        func timestamp(_ seconds: Double) -> String {
            let ms = Int((seconds * 1000).rounded())
            return String(format: "%02d:%02d:%02d,%03d", ms / 3600000, (ms / 60000) % 60, (ms / 1000) % 60, ms % 1000)
        }
        let pastedText = splitTrack.enumerated().map { index, cue in
            "\(index + 1)\n\(timestamp(cue.start)) --> \(timestamp(cue.end))\n\(cue.text)"
        }.joined(separator: "\n\n")
        let pastedCues = try CaptionParser.parse(Data(pastedText.utf8))
        try reopened.addProvidedTranslation(mediaName: manualName, cues: pastedCues)
        XCTAssertFalse(pasteRequest.matches(draft: nil, source: [], lesson: reopened.lesson))
        XCTAssertThrowsError(try reopened.addProvidedTranslation(mediaName: manualName, cues: pastedCues))
        let manualReload = StudyModel(root: root)
        XCTAssertEqual(manualReload.lesson?.vietnamese, vi)
        XCTAssertEqual(manualReload.lesson?.saved, Set([en[0].id]))
        XCTAssertEqual(manualReload.lesson?.translationText(for: en[0]), vi[0].text)
        XCTAssertNil(manualReload.lesson?.translationSource)
        XCTAssertEqual(reopened.library.count, 2)
        print("NATIVE_TRANSLATION_STORAGE fixture only: source learning, stale/echo rejection, manual fallback and restore passed")
        if #available(iOS 18.0, *) {
            let status = await LanguageAvailability().status(from: Locale.Language(identifier: "en"), to: Locale.Language(identifier: "vi"))
            print("DEVICE_TRANSLATION_AVAILABILITY", String(describing: status))
            if #available(iOS 26.0, *), status == .installed {
                // No download or network service in CI. Measure actual output if an installed pack exists.
                let session = TranslationSession(installedSource: Locale.Language(identifier: "en"), target: Locale.Language(identifier: "vi"))
                let samples = en.map(\.text) + [
                    "Do not rotate the valve at 7:05 p.m.",
                    "The pressure sensor reads minus 2.5 degrees Celsius.",
                    "The firewall blocks inbound connections, not outbound connections.",
                    "Do not start the backup before 11:55 p.m.; check it again at 12:05 a.m.",
                    "Don't restart the pressure sensor."
                ]
                do {
                    let actual = try await session.translations(from: samples.enumerated().map {
                        TranslationSession.Request(sourceText: $0.element, clientIdentifier: String($0.offset))
                    })
                    let references = vi.map(\.text) + [
                        "Đừng xoay van lúc 7 giờ 05 tối.",
                        "Cảm biến áp suất đọc âm 2,5 độ C.",
                        "Tường lửa chặn kết nối đi vào, không chặn kết nối đi ra.",
                        "Đừng bắt đầu sao lưu trước 23 giờ 55; kiểm tra lại lúc 00 giờ 05.",
                        "Đừng khởi động lại cảm biến áp suất."
                    ]
                    for item in actual {
                        print("DEVICE_TRANSLATION_ACTUAL", item.sourceText, "=>", item.targetText)
                        if let id = item.clientIdentifier, let index = Int(id), references.indices.contains(index) {
                            print("DEVICE_TRANSLATION_REFERENCE", id, references[index])
                        }
                    }
                    let probeCues = samples.enumerated().map { index, sample in
                        Cue(id: String(index), start: Double(index), end: Double(index + 1), text: sample)
                    }
                    do {
                        _ = try TranslationResult.alignedCues(source: probeCues,
                            responses: actual.compactMap { item in
                                item.clientIdentifier.map { ($0, item.targetText) }
                            })
                        print("DEVICE_TRANSLATION_STRUCTURAL_GUARD passed; semantic quality still requires reference review")
                    } catch {
                        print("DEVICE_TRANSLATION_STRUCTURAL_GUARD rejected", error.localizedDescription)
                    }
                } catch { print("DEVICE_TRANSLATION_NOT_VERIFIED", error.localizedDescription) }
            } else {
                print("DEVICE_TRANSLATION_NOT_VERIFIED no installed EN–VI model")
            }
        }
    }

    @MainActor
    private func waitUntil(_ message: String, condition: () -> Bool) async throws {
        let deadline = Date().addingTimeInterval(15)
        while Date() < deadline {
            if condition() { return }
            try await Task.sleep(nanoseconds: 40_000_000)
        }
        XCTFail("Timeout: \(message)")
        throw NSError(domain: "NativeLessonTests", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }
}
