import SwiftUI
import AVKit
import UniformTypeIdentifiers
import Translation
import UIKit
import Speech
#if DEBUG
import OSLog
#endif

// Opt-in for disposable UI-test fixtures only; never log paths, titles or text.
// The call surface exists in both configurations; Release never evaluates the message.
func nativeFixtureDiagnostic(_ message: @autoclosure () -> String) {
    #if DEBUG
    guard ProcessInfo.processInfo.arguments.contains("--lf-ui-diagnostics") else { return }
    // OSLog interpolation itself captures values in an escaping autoclosure.
    // Resolve our caller's non-escaping closure once, only after opt-in.
    let resolvedMessage = message()
    Logger(subsystem: "org.linguaflow.candidate.diagnostics", category: "fixture").notice("\(resolvedMessage, privacy: .public)")
    #endif
}

// Bound the AVFoundation metadata operation without waiting for a cancelled
// child task to finish. An obsolete result must not continue an import.
@MainActor
final class MediaInspectionDeadline {
    private var continuation: CheckedContinuation<Double, Error>?
    private var worker: Task<Void, Never>?
    private var timeout: Task<Void, Never>?

    func inspect(nanoseconds: UInt64 = 45_000_000_000,
                 cancel: @escaping () -> Void,
                 operation: @escaping () async throws -> Double) async throws -> Double {
        try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            self.worker = Task {
                do { self.finish(.success(try await operation())) }
                catch { self.finish(.failure(error)) }
            }
            self.timeout = Task {
                try? await Task.sleep(nanoseconds: nanoseconds)
                guard !Task.isCancelled else { return }
                self.finish(.failure(ImportError.mediaInspectionTimedOut))
                cancel()
            }
        }
    }

    private func finish(_ result: Result<Double, Error>) {
        guard let continuation else { return }
        self.continuation = nil
        worker?.cancel()
        worker = nil
        timeout?.cancel()
        timeout = nil
        continuation.resume(with: result)
    }
}

@MainActor
private func inspectLocalMedia(_ asset: AVURLAsset) async throws -> Double {
    try await MediaInspectionDeadline().inspect(cancel: { asset.cancelLoading() }) {
        #if DEBUG
        nativeFixtureDiagnostic("media inspection: playable start")
        #endif
        guard try await asset.load(.isPlayable) else { throw ImportError.invalidMedia }
        #if DEBUG
        nativeFixtureDiagnostic("media inspection: duration start")
        #endif
        let duration = try await asset.load(.duration).seconds
        guard duration.isFinite, duration > 0 else { throw ImportError.invalidMedia }
        #if DEBUG
        nativeFixtureDiagnostic("media inspection: duration ready")
        #endif
        return duration
    }
}

// Local audio containers can be inspected via the audio decoder instead of
// asking the AVAsset playback service for metadata. This also validates that
// samples can actually be decoded. Video and other containers retain the
// AVAsset playability check. No network input or synthetic duration.
private func decodedLocalAudioDuration(_ url: URL) throws -> Double {
    guard url.isFileURL else { throw ImportError.invalidMedia }
    do {
        let file = try AVAudioFile(forReading: url)
        let format = file.processingFormat
        let frames = file.length
        guard frames > 0, format.sampleRate.isFinite, format.sampleRate > 0,
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 1) else {
            throw ImportError.invalidMedia
        }
        try file.read(into: buffer, frameCount: 1)
        guard buffer.frameLength == 1 else { throw ImportError.invalidMedia }
        file.framePosition = frames - 1
        buffer.frameLength = 0
        try file.read(into: buffer, frameCount: 1)
        guard buffer.frameLength == 1 else { throw ImportError.invalidMedia }
        let duration = Double(frames) / format.sampleRate
        guard duration.isFinite, duration > 0 else { throw ImportError.invalidMedia }
        return duration
    } catch {
        throw ImportError.invalidMedia
    }
}

@MainActor
func inspectImportedMedia(_ url: URL) async throws -> Double {
    guard url.isFileURL else { throw ImportError.invalidMedia }
    if ["wav", "wave", "aif", "aiff", "caf"].contains(url.pathExtension.lowercased()) {
        #if DEBUG
        nativeFixtureDiagnostic("media inspection: local audio decoder start")
        #endif
        let duration = try await MediaInspectionDeadline().inspect(cancel: {}) {
            try await Task.detached(priority: .userInitiated) {
                try decodedLocalAudioDuration(url)
            }.value
        }
        #if DEBUG
        nativeFixtureDiagnostic("media inspection: local audio decoder ready")
        #endif
        return duration
    }
    return try await inspectLocalMedia(AVURLAsset(url: url))
}

@main
struct LinguaFlowApp: App {
    var body: some Scene { WindowGroup { StudyView() } }
}

@MainActor
final class StudyModel: ObservableObject {
    @Published var lesson: Lesson?
    @Published var library: [Lesson] = []
    @Published var active: String?
    @Published var error: String?
    @Published var loop: Cue?
    static let playbackRates: [Float] = [0.5, 0.75, 1, 1.25, 1.5]
    @Published var rate: Float = 1
    // AVPlayer's own controls can also start/stop playback. Reflect its
    // current rate rather than guessing from the last LinguaFlow button tap.
    @Published private(set) var playing = false
    @Published private(set) var seeking = false
    @Published private(set) var playbackIssue: String?
    @Published private(set) var importing = false
    let player = AVPlayer()
    private var observer: Any?
    private var rateObserver: NSKeyValueObservation?
    private var itemStatusObserver: NSKeyValueObservation?
    private var seekDeadline: Task<Void, Never>?
    private var lastSaved: Double = -1
    private let root: URL
    private var seekGeneration = 0
    private var pendingSeek = PlaybackSeekQueue()
    private var playAfterSeek = false
    static let starterMediaName = "builtin-least-privilege-v1.mp4"
    static let starterTitle = "Least privilege / Đặc quyền tối thiểu"
    private var record: URL { root.appendingPathComponent("lesson.json") }
    private func archive(_ lesson: Lesson) -> URL { root.appendingPathComponent(lesson.mediaName + ".json") }
    private func refreshLibrary() {
        let files = (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        library = files.filter { $0.pathExtension == "json" && $0 != record }.compactMap { try? JSONDecoder().decode(Lesson.self, from: Data(contentsOf: $0)) }.sorted { $0.title < $1.title }
    }

    init(root: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("LinguaFlow", isDirectory: true)) {
        self.root = root
        do {
            try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: record.path) {
                let saved = try JSONDecoder().decode(Lesson.self, from: Data(contentsOf: record))
                let latest = (try? JSONDecoder().decode(Lesson.self, from: Data(contentsOf: archive(saved)))) ?? saved
                open(latest)
            }
            refreshLibrary()
        } catch { self.error = error.localizedDescription }
        rateObserver = player.observe(\.rate, options: [.initial, .new]) { [weak self] _, _ in
            Task { @MainActor in
                guard let self else { return }
                // Re-read on the main actor; a queued notification can predate
                // a pause, seek or replacement of the current media item.
                let next = self.player.rate > 0
                if self.playing != next { self.playing = next }
            }
        }
        observer = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.2, preferredTimescale: 600), queue: .main) { [weak self] _ in
            // The callback is a wake-up, not a snapshot to apply later.
            // A queued sample can predate a seek or a player item replacement.
            Task { @MainActor in
                guard let self else { return }
                self.tick(self.player.currentTime().seconds)
            }
        }
    }

    deinit {
        rateObserver?.invalidate()
        if let observer { player.removeTimeObserver(observer) }
    }

    @discardableResult
    func persist() -> Bool {
        guard let lesson else { return true }
        do {
            let data = try JSONEncoder().encode(lesson)
            try data.write(to: archive(lesson), options: .atomic)
            try data.write(to: record, options: .atomic)
            if let index = library.firstIndex(where: { $0.mediaName == lesson.mediaName }) {
                library[index] = lesson
            }
            return true
        } catch {
            self.error = "Không lưu được bài: " + error.localizedDescription
            return false
        }
    }

    /// Selecting a speed while paused must not begin playback.
    func setPlaybackRate(_ value: Float) {
        guard Self.playbackRates.contains(value) else { return }
        rate = value
        if player.rate != 0 { player.rate = value }
    }

    func pauseAndPersist() {
        playAfterSeek = false
        player.pause()
        if playbackIssue == nil, !seeking, var current = lesson, player.currentTime().seconds.isFinite {
            current.position = max(0, player.currentTime().seconds)
            lesson = current
        }
        persist()
    }

    func switchLesson(_ value: Lesson) {
        if value.mediaName == lesson?.mediaName { return }
        pauseAndPersist()
        guard error == nil else { return }
        let latest = (try? JSONDecoder().decode(Lesson.self, from: Data(contentsOf: archive(value)))) ?? value
        open(latest)
        persist()
        refreshLibrary()
    }

    func open(_ value: Lesson) {
        pendingSeek.clear()
        seekGeneration += 1
        seekDeadline?.cancel()
        seekDeadline = nil
        itemStatusObserver?.invalidate()
        itemStatusObserver = nil
        player.pause()
        player.replaceCurrentItem(with: nil)
        seeking = false
        playAfterSeek = false
        lesson = value
        loop = nil
        active = nil
        lastSaved = -1
        playbackIssue = nil
        let url: URL?
        if value.mediaName == Self.starterMediaName {
            url = Bundle.main.url(forResource: "builtin-least-privilege-v1", withExtension: "mp4")
        } else {
            url = root.appendingPathComponent(value.mediaName)
        }
        guard let url, FileManager.default.isReadableFile(atPath: url.path) else {
            playbackIssue = "Không tìm thấy tệp video hoặc audio. Bạn vẫn có thể đọc và ôn phụ đề đã lưu."
            return
        }
        let item = AVPlayerItem(url: url)
        player.replaceCurrentItem(with: item)
        itemStatusObserver = item.observe(\.status, options: [.initial, .new]) { [weak self] observed, _ in
            Task { @MainActor in
                guard let self, self.player.currentItem === observed else { return }
                if observed.status == .failed {
                    self.failPlayback("Không phát được video hoặc audio. Hãy thử lại; phụ đề và tiến độ vẫn được giữ.")
                } else if observed.status == .readyToPlay {
                    self.beginPendingSeekIfReady()
                }
            }
        }
        jump(to: max(0, value.position), autoplay: false)
    }

    func retryPlayback() {
        guard let current = lesson else { return }
        open(current)
    }

    private func failPlayback(_ message: String) {
        pendingSeek.clear()
        seekGeneration += 1
        seekDeadline?.cancel()
        seekDeadline = nil
        seeking = false
        playAfterSeek = false
        loop = nil
        active = nil
        player.pause()
        player.currentItem?.cancelPendingSeeks()
        playbackIssue = message
    }

    // One stable archive for the bundled example. Play the read-only app asset
    // directly; never copy it into, delete, or overwrite the user's media library.
    func openStarterLesson() async throws {
        guard !importing else { return }
        importing = true
        defer { importing = false }
        let name = Self.starterMediaName
        guard let media = Bundle.main.url(forResource: "builtin-least-privilege-v1", withExtension: "mp4"),
              let en = Bundle.main.url(forResource: "builtin-least-privilege-v1-en", withExtension: "srt"),
              let vi = Bundle.main.url(forResource: "builtin-least-privilege-v1-vi", withExtension: "srt") else {
            throw ImportError.invalidMedia
        }
        if lesson?.mediaName == name { return }
        // The read-only bundled MP4 and authored captions ship together and
        // their real duration/alignment is checked by the native playback test.
        // Do not gate opening this lesson on a second AVFoundation metadata
        // session before the player: a cold media service can stall that load.
        // open() still handles missing media, player failure and seek timeout;
        // imported user media continues to require full duration validation.
        guard FileManager.default.isReadableFile(atPath: media.path) else { throw ImportError.invalidMedia }
        let source = try CaptionParser.parse(Data(contentsOf: en))
        let translated = try CaptionParser.parse(Data(contentsOf: vi))
        guard !source.isEmpty, CaptionParser.aligned(source, translated) else { throw ImportError.misaligned }
        pauseAndPersist()
        guard error == nil else { return }
        let initial = Lesson(mediaName: name, title: Self.starterTitle,
                             english: source, vietnamese: translated, translationSource: "bundled-authored")
        let destination = archive(initial)
        let result: Lesson
        if FileManager.default.fileExists(atPath: destination.path) {
            // Existing progress and corrections must survive opening the sample again.
            let saved = try JSONDecoder().decode(Lesson.self, from: Data(contentsOf: destination))
            guard saved.mediaName == name, saved.english == source, saved.vietnamese == translated else {
                throw ImportError.staleTranslation
            }
            result = saved
        } else {
            result = initial
            try JSONEncoder().encode(result).write(to: destination, options: .atomic)
        }
        try JSONEncoder().encode(result).write(to: record, options: .atomic)
        open(result)
        refreshLibrary()
    }

    func importLesson(media: URL, title: String, english: [Cue], vietnamese: [Cue], englishSource: String? = nil) async throws {
        guard !importing else { return }
        importing = true
        defer { importing = false }
        guard !english.isEmpty else { throw ImportError.misaligned }
        let paired: [Cue]
        if vietnamese.isEmpty { paired = [] }
        else { paired = try ProvidedCaptionTrack.matching(source: english, target: vietnamese) }
        let accessing = media.startAccessingSecurityScopedResource()
        defer { if accessing { media.stopAccessingSecurityScopedResource() } }
        let duration = try await inspectImportedMedia(media)
        guard english.allSatisfy({ $0.end <= duration + 0.25 }),
              vietnamese.allSatisfy({ $0.end <= duration + 0.25 }) else { throw ImportError.captionBeyondMedia }
        let name = UUID().uuidString + "." + media.pathExtension
        let dest = root.appendingPathComponent(name)
        #if DEBUG
        nativeFixtureDiagnostic("media import: copy start")
        #endif
        try FileManager.default.copyItem(at: media, to: dest)
        #if DEBUG
        nativeFixtureDiagnostic("media import: copy complete")
        #endif
        let result = Lesson(mediaName: name, title: title,
                            english: english, vietnamese: paired, englishSource: englishSource)
        do { let data = try JSONEncoder().encode(result); try data.write(to: archive(result), options: .atomic); try data.write(to: record, options: .atomic) }
        catch { try? FileManager.default.removeItem(at: archive(result)); try? FileManager.default.removeItem(at: dest); throw error }
        #if DEBUG
        nativeFixtureDiagnostic("media import: archive complete; open start")
        #endif
        open(result)
        refreshLibrary()
        #if DEBUG
        nativeFixtureDiagnostic("media import: open complete")
        #endif
    }

    // Explicitly invoked for a learner-owned local file, never a stream.
    func generateEnglish(media: URL) async throws -> [Cue] {
        // Reject network URLs before constructing AVURLAsset or requesting permission.
        guard media.isFileURL, FileManager.default.isReadableFile(atPath: media.path) else { throw ImportError.invalidMedia }
        guard !importing else { throw SpeechCaptionError.unavailable }
        importing = true
        defer { importing = false }
        let asset = AVURLAsset(url: media)
        #if DEBUG
        nativeFixtureDiagnostic("speech: media inspection start")
        #endif
        let duration: Double
        do {
            duration = try await MediaInspectionDeadline().inspect(cancel: { asset.cancelLoading() }) {
                try await asset.load(.duration).seconds
            }
        } catch ImportError.mediaInspectionTimedOut {
            throw SpeechCaptionError.audioPreparationTimedOut
        } catch {
            throw SpeechCaptionError.unavailable
        }
        #if DEBUG
        nativeFixtureDiagnostic("speech: media inspection complete")
        #endif
        guard duration.isFinite, duration > 0, duration <= 60 else { throw SpeechCaptionError.invalidDuration }
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
              recognizer.supportsOnDeviceRecognition else { throw SpeechCaptionError.unavailable }
        #if DEBUG
        nativeFixtureDiagnostic("speech: authorization request")
        #endif
        let authorization = try await SpeechAuthorizationDeadline().request(
            current: SFSpeechRecognizer.authorizationStatus(),
            start: { completion in SFSpeechRecognizer.requestAuthorization(completion) }
        )
        #if DEBUG
        nativeFixtureDiagnostic("speech: authorization result \(authorization.rawValue)")
        #endif
        guard authorization == .authorized else { throw SpeechCaptionError.denied }
        #if DEBUG
        nativeFixtureDiagnostic("speech: local capability \(recognizer.supportsOnDeviceRecognition) available \(recognizer.isAvailable)")
        #endif
        guard recognizer.supportsOnDeviceRecognition, recognizer.isAvailable else { throw SpeechCaptionError.unavailable }
        // Export only the selected local file's audio to a disposable app-owned URL.
        let audio = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".m4a")
        defer { try? FileManager.default.removeItem(at: audio) }
        guard let exporter = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else {
            throw SpeechCaptionError.unavailable
        }
        exporter.outputURL = audio
        exporter.outputFileType = .m4a
        #if DEBUG
        nativeFixtureDiagnostic("speech: audio export start")
        #endif
        try await SpeechAudioExportDeadline().run(
            cancel: { exporter.cancelExport() },
            cleanupLate: { try? FileManager.default.removeItem(at: audio) },
            start: { completion in
                exporter.exportAsynchronously {
                    completion(exporter.status == .completed ? .success(()) : .failure(SpeechCaptionError.unavailable))
                }
            }
        )
        #if DEBUG
        nativeFixtureDiagnostic("speech: audio export complete")
        #endif
        let request = SFSpeechURLRecognitionRequest(url: audio)
        request.requiresOnDeviceRecognition = true
        request.shouldReportPartialResults = false
        guard recognizer.supportsOnDeviceRecognition else { throw SpeechCaptionError.unavailable }
        #if DEBUG
        nativeFixtureDiagnostic("speech: recognition start")
        #endif
        let words = try await LocalSpeechOperation().recognize(recognizer: recognizer, request: request)
        return try SpeechCaptions.cues(words, mediaDuration: duration)
    }

    // The existing current-record pointer resolves the archive on relaunch.
    // Re-read current lesson identity before committing asynchronous results.
    func addDeviceTranslation(mediaName: String, source: [Cue], responses: [(String, String)]) throws {
        guard var current = lesson, current.mediaName == mediaName,
              current.english == source, current.vietnamese.isEmpty else { throw ImportError.staleTranslation }
        current.vietnamese = try TranslationResult.alignedCues(source: source, responses: responses)
        current.translationSource = "apple-device"
        try commitTranslation(current)
    }

    func addProvidedTranslation(mediaName: String, cues: [Cue]) throws {
        guard var current = lesson, current.mediaName == mediaName,
              current.vietnamese.isEmpty else { throw ImportError.staleTranslation }
        current.vietnamese = try ProvidedCaptionTrack.matching(source: current.english, target: cues)
        current.translationSource = nil
        try commitTranslation(current)
    }

    func editTranslation(mediaName: String, cue: Cue, expected: String?, text: String) throws {
        guard var current = lesson, current.mediaName == mediaName else { throw ImportError.staleTranslation }
        try current.editTranslation(cue: cue, expected: expected, text: text)
        try commitTranslation(current)
    }

    func setWordNote(mediaName: String, cue: Cue, term: String, expected: WordNote?, meaning: String?) throws {
        guard var current = lesson, current.mediaName == mediaName else { throw ImportError.staleTranslation }
        try current.setWordNote(cue: cue, term: term, expected: expected, meaning: meaning)
        try commitTranslation(current)
    }

    private func commitTranslation(_ current: Lesson) throws {
        try JSONEncoder().encode(current).write(to: archive(current), options: .atomic)
        lesson = current
        refreshLibrary()
    }

    func tick(_ position: Double) {
        guard playbackIssue == nil, !seeking, position.isFinite, var current = lesson else { return }
        if let loop, position >= loop.end && player.rate != 0 {
            jump(to: loop.start, autoplay: true)
            return
        }
        let nextActive = current.english.first(where: { $0.start <= position && position < $0.end })?.id
        // Avoid publishing five identical values per second while a cue is
        // unchanged. Continuous SwiftUI updates can delay touch/AX snapshots.
        if nextActive != active {
            #if DEBUG
            let index = current.english.firstIndex(where: { $0.id == nextActive }) ?? -1
            nativeFixtureDiagnostic("cue-transition seconds=\(position) index=\(index) rate=\(player.rate)")
            #endif
            active = nextActive
        }
        if abs(position - lastSaved) >= 1 {
            current.position = position
            lesson = current
            lastSaved = position
            persist()
        }
    }

    func seek(_ cue: Cue, repeatCue: Bool = false) {
        guard playbackIssue == nil, lesson?.english.contains(cue) == true else { return }
        loop = repeatCue ? cue : nil
        jump(to: cue.start, autoplay: true)
    }

    // Read a sentence without racing the next caption or resuming playback.
    // Inspect a frame within the cue rather than pausing on the prior frame
    // at a boundary. Playback/repeat still begin at the exact cue start.
    func study(_ cue: Cue) {
        guard playbackIssue == nil, lesson?.english.contains(cue) == true else { return }
        loop = nil
        jump(to: cue.pausedStudyPosition, autoplay: false, persistOnArrival: true)
    }

    private func jump(to seconds: Double, autoplay: Bool, persistOnArrival: Bool = false) {
        guard playbackIssue == nil else { return }
        seekGeneration += 1
        let generation = seekGeneration
        seekDeadline?.cancel()
        seeking = true
        playAfterSeek = autoplay
        player.pause()
        seekDeadline = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 30_000_000_000)
            guard !Task.isCancelled, let self, self.seekGeneration == generation else { return }
            self.failPlayback("Mở hoặc tua video quá lâu. Hãy thử lại; phụ đề và tiến độ vẫn được giữ.")
        }
        pendingSeek.replace(PlaybackSeekIntent(generation: generation, seconds: seconds, autoplay: autoplay, persistOnArrival: persistOnArrival))
        beginPendingSeekIfReady()
    }

    private func beginPendingSeekIfReady() {
        guard let item = player.currentItem,
              let intent = pendingSeek.takeIfReady(item.status == .readyToPlay, generation: seekGeneration) else { return }
        let generation = intent.generation
        let seconds = intent.seconds
        let autoplay = intent.autoplay
        let persistOnArrival = intent.persistOnArrival
        // Preserve millisecond subtitle boundaries (e.g. 2.612s) rather
        // than rounding them backwards on a 600-tick clock.
        player.seek(to: CMTime(seconds: seconds, preferredTimescale: 60_000), toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] finished in
            Task { @MainActor in
                guard let self, self.seekGeneration == generation else { return }
                self.seekDeadline?.cancel()
                self.seekDeadline = nil
                self.seeking = false
                #if DEBUG
                nativeFixtureDiagnostic("seek completed=\(finished) requested=\(seconds) actual=\(self.player.currentTime().seconds) autoplay=\(autoplay)")
                #endif
                guard finished else {
                    self.failPlayback("Không tua được video hoặc audio. Hãy thử lại; phụ đề và tiến độ vẫn được giữ.")
                    return
                }
                self.tick(self.player.currentTime().seconds)
                if self.playAfterSeek { self.player.rate = self.rate }
                else if persistOnArrival { self.pauseAndPersist() }
            }
        }
    }

    func save(_ cue: Cue) {
        guard var current = lesson else { return }
        if current.saved.contains(cue.id) { current.saved.remove(cue.id) } else { current.saved.insert(cue.id) }
        let previous = lesson
        lesson = current
        if !persist() { lesson = previous }
    }
}

// The system permission callback may never arrive on an unavailable simulator
// (or while the learner declines to respond). Keep the draft usable and ignore
// any late completion after a timeout. No permission bypass or network fallback.
@MainActor
final class SpeechAuthorizationDeadline {
    private var continuation: CheckedContinuation<SFSpeechRecognizerAuthorizationStatus, Error>?
    private var timeout: Task<Void, Never>?

    func request(current: SFSpeechRecognizerAuthorizationStatus,
                 nanoseconds: UInt64 = 30_000_000_000,
                 start: (@escaping (SFSpeechRecognizerAuthorizationStatus) -> Void) -> Void) async throws -> SFSpeechRecognizerAuthorizationStatus {
        guard current == .notDetermined else { return current }
        return try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            timeout = Task {
                try? await Task.sleep(nanoseconds: nanoseconds)
                if !Task.isCancelled { self.finish(.failure(SpeechCaptionError.authorizationTimedOut)) }
            }
            start { status in
                Task { @MainActor in self.finish(.success(status)) }
            }
        }
    }

    private func finish(_ result: Result<SFSpeechRecognizerAuthorizationStatus, Error>) {
        guard let continuation else { return }
        self.continuation = nil
        timeout?.cancel()
        timeout = nil
        continuation.resume(with: result)
    }
}

// An export callback might never arrive. Resolve the caller once, cancel on
// timeout, and remove a late output only for the timed-out operation.
@MainActor
final class SpeechAudioExportDeadline {
    private var continuation: CheckedContinuation<Void, Error>?
    private var timeout: Task<Void, Never>?
    private var timedOut = false

    func run(nanoseconds: UInt64 = 30_000_000_000,
             cancel: @escaping () -> Void,
             cleanupLate: @escaping () -> Void,
             start: (@escaping (Result<Void, Error>) -> Void) -> Void) async throws {
        try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            timeout = Task {
                try? await Task.sleep(nanoseconds: nanoseconds)
                guard !Task.isCancelled else { return }
                self.timedOut = true
                #if DEBUG
                nativeFixtureDiagnostic("speech: audio export deadline")
                #endif
                self.finish(.failure(SpeechCaptionError.audioPreparationTimedOut))
                cancel()
            }
            start { result in
                Task { @MainActor in
                    if self.timedOut { cleanupLate() }
                    else { self.finish(result) }
                }
            }
        }
    }

    private func finish(_ result: Result<Void, Error>) {
        guard let continuation else { return }
        self.continuation = nil
        timeout?.cancel()
        timeout = nil
        continuation.resume(with: result)
    }
}

// Resolve completion only once; errors and timeout cannot publish partial cues.
@MainActor
private final class LocalSpeechOperation {
    private var continuation: CheckedContinuation<[RecognizedWord], Error>?
    private var recognition: SFSpeechRecognitionTask?
    private var timeout: Task<Void, Never>?
    func recognize(recognizer: SFSpeechRecognizer, request: SFSpeechURLRecognitionRequest) async throws -> [RecognizedWord] {
        try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            recognition = recognizer.recognitionTask(with: request) { result, error in
                Task { @MainActor in
                    guard self.continuation != nil else { return }
                    if let error {
                        let diagnostic = error as NSError
                        #if DEBUG
                        nativeFixtureDiagnostic("speech: provider error \(diagnostic.domain) \(diagnostic.code)")
                        #endif
                        self.finish(.failure(SpeechCaptionError.providerFailure(diagnostic)))
                    }
                    else if let result, result.isFinal {
                        #if DEBUG
                        nativeFixtureDiagnostic("speech: final result received")
                        #endif
                        let words = result.bestTranscription.segments.map {
                            RecognizedWord(text: $0.substring, start: $0.timestamp, duration: $0.duration)
                        }
                        self.finish(.success(words))
                    }
                }
            }
            timeout = Task {
                try? await Task.sleep(nanoseconds: 60_000_000_000)
                if !Task.isCancelled {
                    #if DEBUG
                    nativeFixtureDiagnostic("speech: recognition deadline")
                    #endif
                    self.finish(.failure(SpeechCaptionError.timedOut))
                }
            }
        }
    }
    private func finish(_ result: Result<[RecognizedWord], Error>) {
        guard let continuation else { return }
        self.continuation = nil
        timeout?.cancel()
        timeout = nil
        recognition?.cancel()
        recognition = nil
        continuation.resume(with: result)
    }
}

// Present the actual Files browser rather than an app-built imitation. UIKit's
// delegate lets cancellation leave the current draft untouched, and a full
// screen cover avoids the iPad floating popover's unreliable selection path.
private struct LessonDocumentPicker: UIViewControllerRepresentable {
    let contentTypes: [UTType]
    let copySelectedMedia: Bool
    let onSelection: (URL?) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onSelection: onSelection) }

    func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        // The lesson owns a copy of media; it never edits the provider's
        // original. Request the system import-copy handoff for that use case.
        // Captions stay open-in-place so their size can be checked before
        // copying or decoding; the parser retains the existing scoped access.
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: contentTypes, asCopy: copySelectedMedia)
        picker.allowsMultipleSelection = false
        picker.delegate = context.coordinator
        nativeFixtureDiagnostic("picker created copy=\(copySelectedMedia)")
        return picker
    }

    func updateUIViewController(_ uiViewController: UIDocumentPickerViewController, context: Context) {}

    final class Coordinator: NSObject, UIDocumentPickerDelegate {
        private var onSelection: ((URL?) -> Void)?
        init(onSelection: @escaping (URL?) -> Void) { self.onSelection = onSelection }

        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            nativeFixtureDiagnostic("picker delegate selected count=\(urls.count)")
            finish(urls.first)
        }

        func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
            nativeFixtureDiagnostic("picker delegate cancelled")
            finish(nil)
        }

        private func finish(_ url: URL?) {
            let callback = onSelection
            onSelection = nil
            callback?(url)
        }
    }
}

struct StudyView: View {
    @StateObject private var model = StudyModel()
    @Environment(\.scenePhase) private var phase
    @State private var documentImportError: String?
    @State private var documentRequest: LocalDocumentRequest?
    @State private var documentHandoff = LocalDocumentHandoff()
    @State private var localPasteRequest: LocalDocumentRequest?
    @State private var media: URL?
    @State private var mediaTitle = ""
    @State private var english: [Cue] = []
    @State private var generatedEnglish = false
    @State private var vietnamese: [Cue] = []
    @State private var selected: Cue?
    @State private var detailDetent: PresentationDetent = .medium
    @State private var lastFollowedCaption: String?
    @State private var review = false
    @State private var showInformation = false
    @State private var showYouTube = false
    var body: some View {
        NavigationStack {
            GeometryReader { geometry in
                if let lesson = model.lesson {
                    // Portrait tablets benefit from a larger inline video and readable full-width captions.
                    // Reserve side-by-side study for genuinely wide windows.
                    if geometry.size.width >= 700 && geometry.size.width > geometry.size.height {
                        HStack(alignment: .top) {
                            playerPanel(lesson, videoHeight: min(geometry.size.width * 0.48 * 9 / 16, geometry.size.height * 0.52))
                                .frame(width: geometry.size.width * 0.48)
                            transcript(lesson)
                        }
                    } else {
                        VStack(spacing: 8) {
                            playerPanel(lesson, videoHeight: min(geometry.size.width * 9 / 16, geometry.size.height * 0.34))
                            transcript(lesson).layoutPriority(1)
                        }
                    }
                } else {
                    ScrollView { VStack(alignment: .leading, spacing: 20) {
                        Text("Học bằng video của bạn").font(.largeTitle.bold())
                        starterButton
                        Text("Bài mẫu có sẵn trong ứng dụng, không cần mạng. Phụ đề Anh–Việt được soạn sẵn.")
                            .font(.footnote).foregroundStyle(.secondary)
                        if model.importing {
                            ProgressView("Đang mở hoặc xử lý bài học…")
                                .accessibilityIdentifier("local-import-progress")
                        }
                        Text("Chọn video hoặc audio bạn có quyền sử dụng và nhập phụ đề Anh, hoặc thử tạo phụ đề tại chỗ cho clip ngắn. Thêm phụ đề Việt cùng mốc nếu có; trên thiết bị hỗ trợ, bạn có thể thử dịch tại chỗ. Tệp được lưu trên thiết bị.")
                        Button("Học bằng link YouTube") { model.pauseAndPersist(); showYouTube = true }.buttonStyle(.bordered)
                        importControls
                    }.padding() }.accessibilityIdentifier("local-import-scroll")
                }
            }
            .padding(.horizontal, 12)
            .navigationTitle("LinguaFlow")
            .safeAreaInset(edge: .bottom, spacing: 0) {
                // UIKit can dismiss the document controller before SwiftUI's
                // cover onDismiss executes. Keep the error on the study page
                // instead of attempting to present a second modal.
                if let message = documentImportError {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(message)
                            .foregroundStyle(.primary)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("document-import-error")
                        Button("Đóng thông báo") { documentImportError = nil }
                            .frame(minHeight: 44)
                            .accessibilityIdentifier("dismiss-document-import-error")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding()
                    .background(.regularMaterial)
                }
            }
            .overlay(alignment: .bottom) {
                if model.importing && model.lesson != nil { ProgressView("Đang xử lý tệp…").padding().background(.regularMaterial, in: Capsule()) }
            }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        // This is a non-study screen; do not keep a lesson
                        // playing behind legal/support information.
                        model.pauseAndPersist()
                        guard model.error == nil else { return }
                        nativeFixtureDiagnostic("privacy information requested")
                        showInformation = true
                    } label: {
                        Image(systemName: "info.circle").frame(minWidth: 44, minHeight: 44)
                    }.accessibilityLabel("Quyền riêng tư và hỗ trợ").accessibilityIdentifier("open-information")
                }
                ToolbarItemGroup(placement: .topBarTrailing) {
                    if model.lesson != nil {
                        Button("Ôn tập") { review = true }.accessibilityIdentifier("open-review")
                        Menu("Thư viện") {
                            ForEach(model.library, id: \.mediaName) { item in Button(item.title) { model.switchLesson(item) } }
                            if !model.library.contains(where: { $0.mediaName == StudyModel.starterMediaName }) { starterButton }
                            Divider()
                            Button("Học bằng link YouTube") { model.pauseAndPersist(); showYouTube = true }
                            importControls
                        }
                    }
                }
            }
            // Make the request itself the presentation state. A Boolean cover
            // could be built before the separate optional request was visible,
            // leaving an empty cover instead of the system document picker.
            .fullScreenCover(item: $documentRequest) { request in
                LessonDocumentPicker(contentTypes: request.kind == 0 ? [.movie, .audio] : [.item],
                                     copySelectedMedia: request.kind == 0) { url in
                    // Ignore delayed callbacks from an earlier picker, including
                    // cancellation: they must not dismiss a newer picker.
                    // UIKit may dismiss the cover (and clear documentRequest)
                    // before calling didPickDocumentsAt. Use the separate
                    // one-shot handoff identity, not the presentation binding.
                    guard documentHandoff.finish(request) else {
                        nativeFixtureDiagnostic("picker callback ignored obsolete request")
                        return
                    }
                    nativeFixtureDiagnostic("picker callback current coverPresent=\(documentRequest != nil)")
                    if let url {
                        if request.matches(draft: media, source: english, lesson: model.lesson) {
                            receiveImport(.success(url), request: request)
                        } else {
                            documentImportError = "Bài học hoặc phụ đề đã thay đổi. Hãy chọn tệp lại."
                        }
                    }
                    if documentRequest?.id == request.id { documentRequest = nil }
                }
            }
            .sheet(item: $localPasteRequest) { request in
                CaptionPasteSheet(target: request.kind == 2 || request.kind == 3, accessibilityPrefix: "local-caption-paste") { text in
                    guard localPasteRequest?.id == request.id, !model.importing,
                          request.matches(draft: media, source: english, lesson: model.lesson)
                    else { throw ImportError.staleTranslation }
                    let cues = try CaptionParser.parse(Data(text.utf8))
                    switch request.target {
                    case .english:
                        guard model.lesson == nil else { throw ImportError.staleTranslation }
                        english = cues; vietnamese = []; generatedEnglish = false
                    case .vietnamese:
                        guard model.lesson == nil else { throw ImportError.staleTranslation }
                        vietnamese = try ProvidedCaptionTrack.matching(source: english, target: cues)
                    case let .lessonVietnamese(mediaName, _):
                        try model.addProvidedTranslation(mediaName: mediaName, cues: cues)
                    case .media:
                        throw ImportError.staleTranslation
                    }
                    documentImportError = nil
                }
            }
            .fullScreenCover(isPresented: $showYouTube) { YouTubeStudyView() }
            .sheet(isPresented: $showInformation) {
                AppInformationView()
                    .onAppear { nativeFixtureDiagnostic("privacy information appeared") }
            }
            .sheet(item: $selected, onDismiss: { detailDetent = .medium }) { cue in
                VStack(spacing: 0) {
                    // Playback actions remain reachable even on a floating iPad
                    // sheet, with long captions or while the editor is scrolled.
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 12) { sentencePlaybackActions(cue) }
                        VStack(spacing: 4) { sentencePlaybackActions(cue) }
                    }
                    .padding(.horizontal)
                    .padding(.top, 12)
                    Divider()
                    ScrollView {
                  VStack(alignment: .leading, spacing: 16) {
                    Text(cue.text).font(.title2.bold()).accessibilityIdentifier("detail-source")
                    if let lesson = model.lesson {
                        if let translation = lesson.translationText(for: cue) {
                            Text(translation).font(.title3).accessibilityIdentifier("detail-translation")
                        }
                        Text(lesson.translationLabel(for: cue)).font(.caption).foregroundStyle(.secondary)
                    }
                    if let lesson = model.lesson {
                        CueWordPanel(cue: cue, notes: lesson.wordNotes ?? [], translation: lesson.translationText(for: cue), onBeginEditing: {
                            // Give word lookup its own reading space on both
                            // phone and floating tablet sheets.
                            detailDetent = .large
                        }) { term, expected, meaning in
                            try model.setWordNote(mediaName: lesson.mediaName, cue: cue, term: term, expected: expected, meaning: meaning)
                        }.id(lesson.mediaName + ":" + cue.id)
                    }
                    if let lesson = model.lesson {
                        CueTranslationEditor(current: lesson.translationText(for: cue), onBeginEditing: {
                            if UIDevice.current.userInterfaceIdiom == .phone { detailDetent = .large }
                        }) { expected, text in
                            try model.editTranslation(mediaName: lesson.mediaName, cue: cue, expected: expected, text: text)
                        }.id(lesson.mediaName + ":" + cue.id)
                    }
                  }.frame(maxWidth: .infinity, alignment: .leading).padding()
                    }.scrollDismissesKeyboard(.never)
                        .accessibilityIdentifier("detail-scroll")
                    Divider()
                    // Bookmark and dismissal must remain available regardless
                    // of caption length, translation editor or scroll position.
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 12) { sentenceBookmarkActions(cue) }
                        VStack(spacing: 4) { sentenceBookmarkActions(cue) }
                    }
                    .padding(.horizontal)
                    .padding(.vertical, 4)
                }.presentationDetents([.medium, .large], selection: $detailDetent)
                    .onAppear { nativeFixtureDiagnostic("sentence detail sheet appeared cue=\(cue.id)") }
            }
            .sheet(isPresented: $review) {
                NavigationStack {
                    List {
                        if let lesson = model.lesson {
                            ForEach(lesson.english.filter { lesson.saved.contains($0.id) }) { cue in
                                VStack(alignment: .leading) {
                                    Text(cue.text).font(.headline).accessibilityIdentifier("review-source-\(cue.id)")
                                    Text(lesson.translationText(for: cue) ?? "Chưa có bản dịch tiếng Việt")
                                        .accessibilityIdentifier("review-translation-\(cue.id)")
                                    Text(lesson.translationLabel(for: cue)).font(.caption).foregroundStyle(.secondary)
                                    Button("Nghe lại") { review = false; model.seek(cue, repeatCue: true) }
                                }
                            }
                            if lesson.saved.isEmpty { Text("Chưa có câu đã lưu.") }
                            Section("Từ đã lưu") {
                                if (lesson.wordNotes ?? []).isEmpty { Text("Chưa có từ đã lưu.") }
                                ForEach(lesson.wordNotes ?? []) { note in
                                    if let cue = lesson.english.first(where: { $0.id == note.cueID }) {
                                        SavedWordRow(note: note, cue: cue, translation: lesson.translationText(for: cue)) {
                                            review = false
                                            model.seek(cue, repeatCue: true)
                                        }
                                    }
                                }
                            }
                        }
                    }.navigationTitle("Ôn câu đã lưu").toolbar { Button("Đóng") { review = false } }
                }
            }
            .alert("LinguaFlow", isPresented: Binding(get: { model.error != nil }, set: { if !$0 { model.error = nil } })) {
                Button("OK", role: .cancel) { model.error = nil }
            } message: { Text(model.error ?? "") }
            .onChange(of: phase) { _, value in if value != .active { model.pauseAndPersist() } }
            #if DEBUG
            // UI automation selects the original bundled media as if it came
            // from Files, without supplying captions or granting permissions.
            // No launch argument or fixture selector is compiled into Release.
            .onAppear {
                guard ProcessInfo.processInfo.arguments.contains("--lf-ui-asr-original"),
                      model.lesson == nil, media == nil,
                      let original = Bundle.main.url(forResource: "builtin-least-privilege-v1", withExtension: "mp4") else { return }
                do {
                    let draft = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".mp4")
                    try FileManager.default.copyItem(at: original, to: draft)
                    media = draft
                    mediaTitle = "Original clip recognition test"
                } catch { model.error = error.localizedDescription }
            }
            #endif
        }
    }

    @ViewBuilder
    private func sentencePlaybackActions(_ cue: Cue) -> some View {
        Button { model.study(cue); selected = nil } label: {
            Text("Dừng tại câu này").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.borderedProminent)
        .accessibilityIdentifier("detail-study")
        .accessibilityHint("Dừng video ở đầu câu để đọc phụ đề Anh–Việt theo nhịp của bạn.")
        Button { model.seek(cue, repeatCue: true); selected = nil } label: {
            Text("Lặp câu").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.bordered)
        .accessibilityIdentifier("detail-repeat")
    }

    @ViewBuilder
    private func sentenceBookmarkActions(_ cue: Cue) -> some View {
        Button { model.save(cue) } label: {
            Text(model.lesson?.saved.contains(cue.id) == true ? "Bỏ lưu câu" : "Lưu câu")
                .frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.bordered)
        .accessibilityIdentifier("detail-save")
        Button { selected = nil } label: {
            Text("Đóng").frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.bordered)
        .accessibilityIdentifier("detail-close")
    }

    var starterButton: some View {
        Button {
            Task {
                do { try await model.openStarterLesson() }
                catch { model.error = error.localizedDescription }
            }
        } label: {
            Label("Mở bài mẫu: Đặc quyền tối thiểu", systemImage: "play.rectangle")
                .frame(minHeight: 44)
        }.buttonStyle(.borderedProminent)
            .accessibilityIdentifier("open-starter-lesson")
            .disabled(model.importing)
    }

    private func beginPicking(_ target: LocalDocumentRequest.Target) {
        guard documentRequest == nil, localPasteRequest == nil, !model.importing else { return }
        documentImportError = nil
        // The immutable item drives presentation. Keep its handoff token
        // alive until its delegate returns, or a later request supersedes it.
        let request = LocalDocumentRequest(target: target)
        documentHandoff.begin(request)
        nativeFixtureDiagnostic("picker requested kind=\(request.kind)")
        documentRequest = request
    }

    private func beginLocalPaste(target: Bool) {
        guard let media, documentRequest == nil, localPasteRequest == nil,
              model.lesson == nil, !model.importing, !target || !english.isEmpty else { return }
        let request = LocalDocumentRequest(target: target ? .vietnamese(draft: media, source: english) : .english(draft: media, source: english))
        // Retire any delayed document callback before opening a text draft.
        documentHandoff.begin(request)
        _ = documentHandoff.finish(request)
        documentImportError = nil
        localPasteRequest = request
    }

    private func beginLessonTranslationPaste(_ lesson: Lesson) {
        guard documentRequest == nil, localPasteRequest == nil, !model.importing else { return }
        let request = LocalDocumentRequest(target: .lessonVietnamese(mediaName: lesson.mediaName, source: lesson.english))
        guard request.matches(draft: media, source: english, lesson: model.lesson) else { return }
        // Do not let a late document selection overwrite the explicit text path.
        documentHandoff.begin(request)
        _ = documentHandoff.finish(request)
        model.pauseAndPersist()
        documentImportError = nil
        localPasteRequest = request
    }

    private func receiveImport(_ result: Result<URL, Error>, request: LocalDocumentRequest) {
        let kind = request.kind
        #if DEBUG
        nativeFixtureDiagnostic("picker callback kind=\(kind)")
        #endif
        do {
            let url = try result.get()
            #if DEBUG
            nativeFixtureDiagnostic("picker returned localURL=\(url.isFileURL) kind=\(kind)")
            #endif
            if kind == 0 {
                // Copy immediately while Files grants access; retain an app-owned temporary URL.
                let allowed = url.startAccessingSecurityScopedResource()
                defer { if allowed { url.stopAccessingSecurityScopedResource() } }
                #if DEBUG
                nativeFixtureDiagnostic("media picker securityScope=\(allowed)")
                #endif
                let temp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + "." + url.pathExtension)
                try FileManager.default.copyItem(at: url, to: temp)
                if let old = media { try? FileManager.default.removeItem(at: old) }
                media = temp
                english = []; vietnamese = []; generatedEnglish = false
                mediaTitle = url.deletingPathExtension().lastPathComponent
                #if DEBUG
                nativeFixtureDiagnostic("media draft committed")
                #endif
            } else {
                let allowed = url.startAccessingSecurityScopedResource()
                defer { if allowed { url.stopAccessingSecurityScopedResource() } }
                let cues = try CaptionParser.readFile(url)
                if kind == 1 { english = cues; vietnamese = []; generatedEnglish = false }
                else if kind == 2 {
                    // Keep the previously selected valid track if the
                    // replacement is misaligned; learner can retry now.
                    vietnamese = try ProvidedCaptionTrack.matching(source: english, target: cues)
                }
                else if case let .lessonVietnamese(mediaName, _) = request.target {
                    try model.addProvidedTranslation(mediaName: mediaName, cues: cues)
                }
                #if DEBUG
                if kind == 1 || kind == 2 {
                    nativeFixtureDiagnostic("caption draft committed kind=\(kind) count=\(cues.count) securityScope=\(allowed)")
                }
                #endif
            }
        } catch {
            #if DEBUG
            nativeFixtureDiagnostic("picker error kind=\(kind) code=\((error as NSError).code)")
            #endif
            documentImportError = error.localizedDescription
        }
    }

    var importControls: some View {
        Group {
            Button { beginPicking(.media(previous: media, source: english)) } label: {
                Text(media == nil ? "1. Chọn video / audio" : "✓ Đổi video / audio")
                    .frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
            }.accessibilityIdentifier("choose-local-media")
            if media != nil {
                Text(mediaTitle).font(.subheadline).foregroundStyle(.secondary)
                    .accessibilityIdentifier("selected-local-media")
            }
            Button { if let media { beginPicking(.english(draft: media, source: english)) } } label: {
                Text(english.isEmpty ? "2. Chọn phụ đề tiếng Anh" : "✓ Phụ đề Anh")
                    .frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
            }.disabled(media == nil).accessibilityIdentifier("choose-local-english")
            if media != nil {
                Button("Dán nội dung phụ đề Anh") { beginLocalPaste(target: false) }
                    .frame(minHeight: 44).buttonStyle(.bordered)
                    .accessibilityIdentifier("paste-local-english")
            }
            if media != nil && english.isEmpty {
                Button("Tạo phụ đề Anh tại chỗ (≤ 60 giây)") {
                    guard let media else { return }
                    Task {
                        do {
                            english = try await model.generateEnglish(media: media)
                            generatedEnglish = true
                        } catch { model.error = error.localizedDescription }
                    }
                }.accessibilityIdentifier("generate-local-english")
                Text("Chỉ dùng tệp bạn được phép xử lý. Nhận dạng có thể sai; không gửi audio đi.")
                    .font(.footnote)
            }
            Button { if let media { beginPicking(.vietnamese(draft: media, source: english)) } } label: {
                Text(vietnamese.isEmpty ? "3. Thêm phụ đề Việt (không bắt buộc)" : "✓ Phụ đề Việt")
                    .frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
            }.disabled(english.isEmpty).accessibilityIdentifier("choose-local-vietnamese")
            if !english.isEmpty {
                Button("Dán nội dung phụ đề Việt") { beginLocalPaste(target: true) }
                    .frame(minHeight: 44).buttonStyle(.bordered)
                    .accessibilityIdentifier("paste-local-vietnamese")
            }
            Button("Mở bài học") {
                guard let media else { return }
                Task {
                    do {
                        try await model.importLesson(media: media, title: mediaTitle, english: english, vietnamese: vietnamese, englishSource: generatedEnglish ? "apple-on-device-speech" : nil)
                        try? FileManager.default.removeItem(at: media); self.media = nil; english = []; vietnamese = []; generatedEnglish = false
                    } catch { model.error = error.localizedDescription }
                }
            }.accessibilityIdentifier("open-imported-lesson").disabled(media == nil || english.isEmpty || model.importing)
            if model.importing { ProgressView("Đang kiểm tra tệp…") }
        }
        .buttonStyle(.borderedProminent)
        .disabled(model.importing)
    }

    func playerPanel(_ lesson: Lesson, videoHeight: CGFloat) -> some View {
        VStack(spacing: 8) {
            VideoPlayer(player: model.player)
                .frame(height: max(1, videoHeight))
                .frame(maxWidth: .infinity)
                .accessibilityLabel("Video học")
                .overlay(alignment: .top) {
                    // A loop seek may finish between touch-down and touch-up.
                    // Show transient progress over the local player, never
                    // insert a row that moves the transcript under the finger.
                    if model.seeking && model.playbackIssue == nil {
                        ProgressView("Đang mở hoặc tua video…").font(.footnote)
                            .padding(8).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 8))
                            .accessibilityIdentifier("playback-loading")
                            .allowsHitTesting(false)
                    }
                }
            if let issue = model.playbackIssue {
                VStack(alignment: .leading, spacing: 4) {
                    Text(issue).font(.footnote).accessibilityIdentifier("playback-issue")
                    Button("Thử phát lại") { model.retryPlayback() }
                        .frame(minHeight: 44).accessibilityIdentifier("retry-playback")
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
            if lesson.englishSource == "apple-on-device-speech" { Text("Phụ đề Anh tự nhận dạng — có thể sai").font(.caption).foregroundStyle(.secondary).accessibilityIdentifier("asr-source-label") }
            Group {
                if let cue = lesson.english.first(where: { $0.id == model.active }) {
                    // Keep a long or large-type caption from taking the entire transcript viewport.
                    ScrollView {
                        VStack(spacing: 4) {
                            Text(cue.text).font(.headline).accessibilityIdentifier("active-caption")
                            Text(lesson.translationText(for: cue) ?? "Chưa có bản dịch cho câu này.")
                                .foregroundStyle(.primary).accessibilityIdentifier("active-translation")
                        }.frame(maxWidth: .infinity)
                    }
                } else {
                    // A real caption gap must not resize the controls or transcript.
                    Text("Chạm một câu để nghe").foregroundStyle(.secondary)
                }
            }.frame(height: 88)
            HStack {
                Button {
                    if model.player.rate == 0 { model.player.rate = model.rate }
                    else { model.pauseAndPersist() }
                } label: {
                    Image(systemName: model.playing ? "pause.fill" : "play.fill")
                        .frame(minWidth: 44, minHeight: 44)
                }
                .accessibilityLabel(model.playing ? "Tạm dừng" : "Phát")
                .accessibilityIdentifier("local-play-pause")
                .disabled(model.seeking || model.playbackIssue != nil)
                Menu("Tốc độ \(model.rate, specifier: "%.2g")×") {
                    ForEach(StudyModel.playbackRates, id: \.self) { speed in
                        Button("\(speed, specifier: "%.2g")×") { model.setPlaybackRate(speed) }
                    }
                }.frame(minHeight: 44)
                    .accessibilityIdentifier("local-playback-speed")
                if model.loop != nil { Button("Tắt lặp") { model.loop = nil }.frame(minHeight: 44).accessibilityIdentifier("stop-repeat") }
            }.buttonStyle(.bordered)
        }.padding(.vertical, 4)
    }

    func transcript(_ lesson: Lesson) -> some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 8) {
                    if lesson.vietnamese.isEmpty {
                        if #available(iOS 18.0, *) {
                            DeviceTranslationPanel(source: lesson.english) { responses in
                                try model.addDeviceTranslation(mediaName: lesson.mediaName, source: lesson.english, responses: responses)
                            }.id(lesson.mediaName)
                        } else {
                            Text("Chưa có bản dịch. Dùng phụ đề Việt khi nhập bài; dịch tại chỗ cần iOS/iPadOS 18 trở lên.")
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                        Button("Thêm tệp phụ đề Việt") {
                            beginPicking(.lessonVietnamese(mediaName: lesson.mediaName, source: lesson.english))
                        }.buttonStyle(.bordered).frame(minHeight: 44)
                        Button("Dán nội dung phụ đề Việt") {
                            beginLessonTranslationPaste(lesson)
                        }.buttonStyle(.bordered).frame(minHeight: 44)
                            .accessibilityIdentifier("paste-lesson-vietnamese")
                    } else if lesson.translationSource == "bundled-authored" {
                        Text("Bài mẫu offline · Phụ đề song ngữ soạn sẵn")
                            .font(.footnote).foregroundStyle(.secondary)
                    } else if lesson.translationSource == "apple-device" {
                        Text("Dịch tự động trên thiết bị — hãy đối chiếu với câu gốc.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    ForEach(lesson.english) { cue in
                        HStack(alignment: .top) {
                            Button { model.seek(cue) } label: {
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(String(format: "%d:%02d", Int(cue.start)/60, Int(cue.start)%60)).font(.caption)
                                    Text(cue.text).font(.body.bold())
                                    Text(lesson.translationText(for: cue) ?? "").font(.body)
                                }.frame(maxWidth: .infinity, alignment: .leading)
                            }.buttonStyle(.plain).accessibilityIdentifier("seek-cue-\(cue.id)")
                            Button {
                                nativeFixtureDiagnostic("sentence detail action cue=\(cue.id)")
                                selected = cue
                            } label: { Image(systemName: "text.bubble").frame(width: 44, height: 44) }
                                .accessibilityLabel("Xem nghĩa câu: \(cue.text)").accessibilityIdentifier("detail-cue-\(cue.id)")
                        }.padding(10).background(model.active == cue.id ? Color.accentColor.opacity(0.15) : Color.secondary.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
                            .id(cue.id)
                    }
                }
            }
            .accessibilityIdentifier("lesson-transcript")
            .frame(maxHeight: .infinity)
            .onChange(of: lesson.mediaName) { _, _ in lastFollowedCaption = nil }
            .onChange(of: model.active) { _, value in
                // AVPlayer can briefly land in the gap just before a repeated
                // cue. Do not reposition tappable rows on every loop or while
                // a learner is reading a sentence sheet.
                guard selected == nil, let value else { return }
                let key = lesson.mediaName + ":" + value
                guard lastFollowedCaption != key else { return }
                lastFollowedCaption = key
                proxy.scrollTo(value, anchor: .center)
            }
        }
    }
}

@available(iOS 18.0, *)
struct DeviceTranslationPanel: View {
    let source: [Cue]
    let commit: ([(String, String)]) throws -> Void
    @State private var attempt = TranslationRequestGate()
    @State private var configuration: TranslationSession.Configuration?
    @State private var status = "Chưa có bản dịch tiếng Việt."
    private let en = Locale.Language(identifier: "en")
    private let vi = Locale.Language(identifier: "vi")

    var body: some View {
        // Capture the identity for this configuration. An old async closure
        // cannot publish a result or reset the status of a later attempt.
        let token = attempt.active
        VStack(alignment: .leading, spacing: 8) {
            Text(status).font(.footnote).foregroundStyle(.secondary)
                .accessibilityIdentifier("device-translation-status")
            Button("Dịch Anh → Việt trên thiết bị") {
                guard attempt.begin() != nil else { return }
                status = "Đang kiểm tra bộ dịch…"
            }.buttonStyle(.bordered).disabled(attempt.isBusy).frame(minHeight: 44)
                .accessibilityIdentifier("device-translation-start")
            if attempt.isBusy {
                ProgressView().accessibilityLabel("Đang chuẩn bị bản dịch")
                Button("Hủy dịch") {
                    cancel()
                }.buttonStyle(.bordered).frame(minHeight: 44)
                    .accessibilityIdentifier("device-translation-cancel")
            }
        }
        .task(id: token) {
            guard let token, attempt.contains(token) else { return }
            let availability = await LanguageAvailability().status(from: en, to: vi)
            guard !Task.isCancelled, attempt.contains(token) else { return }
            if availability == .unsupported {
                status = "Thiết bị chưa hỗ trợ dịch Anh–Việt. Bạn vẫn có thể học câu gốc hoặc nhập phụ đề song ngữ."
                finish(token)
            } else {
                status = "Đang dịch… Có thể cần tải gói ngôn ngữ của hệ thống."
                configuration = .init(source: en, target: vi)
            }
        }
        .translationTask(configuration) { session in
            guard let token, attempt.contains(token), !Task.isCancelled else { return }
            do {
                var responses: [(String, String)] = []
                // Limit request memory; no media or file content is sent to an app server.
                for offset in stride(from: 0, to: source.count, by: 32) {
                    try Task.checkCancellation()
                    guard attempt.contains(token) else { return }
                    let cues = source[offset..<min(offset + 32, source.count)]
                    let batch = cues.map { TranslationSession.Request(sourceText: $0.text, clientIdentifier: $0.id) }
                    let result = try await session.translations(from: batch)
                    try Task.checkCancellation()
                    guard attempt.contains(token) else { return }
                    for item in result {
                        guard let id = item.clientIdentifier else { throw ImportError.incompleteTranslation }
                        responses.append((id, item.targetText))
                    }
                    status = "Đã nhận \(responses.count) kết quả cho \(source.count) câu; chưa lưu bản dịch."
                }
                try Task.checkCancellation()
                guard attempt.contains(token) else { return }
                try commit(responses)
                finish(token)
            } catch {
                guard attempt.contains(token) else { return }
                status = "Chưa dịch được. " + error.localizedDescription + " Có thể thử lại; câu gốc không bị mất."
                finish(token)
            }
        }
        .onDisappear { cancel() }
    }

    private func finish(_ token: UUID) {
        guard attempt.finish(token) else { return }
        configuration = nil
    }

    private func cancel() {
        // Invalidate first, then remove the system translation configuration.
        // Cancellation need not wait for the provider to acknowledge it.
        guard attempt.isBusy else { return }
        attempt.cancel()
        configuration = nil
        status = "Đã hủy dịch. Bạn vẫn có thể học câu gốc hoặc nhập phụ đề Việt."
    }
}


struct AppInformationView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section("Dữ liệu bài học") {
                    Text("Bạn chọn video, audio và phụ đề từ Tệp. LinguaFlow lưu bản sao và tiến độ trong vùng dữ liệu của ứng dụng trên thiết bị. Không cần tài khoản.")
                    Text("LinguaFlow không có máy chủ nhận nội dung bài học và không cài SDK quảng cáo hoặc phân tích riêng. Khi mở video YouTube, player chính thức kết nối với Google, có thể hiển thị quảng cáo và xử lý dữ liệu theo chính sách của Google. Tệp và bản sao lưu hệ thống tuân theo chính sách nhà cung cấp.")
                }
                Section("Nhận dạng giọng nói tại chỗ") {
                    Text("Chỉ khi bạn chủ động yêu cầu và cấp quyền, LinguaFlow dùng nhận dạng tiếng Anh tại chỗ cho tệp tối đa 60 giây. Không dùng microphone, không gửi audio lên dịch vụ nhận dạng qua mạng. Nếu không hỗ trợ, hãy nhập SRT/VTT.")
                }
                Section("Dịch trên thiết bị") {
                    Text("Nếu bạn chủ động yêu cầu dịch và hệ thống hỗ trợ cặp ngôn ngữ, iOS có thể yêu cầu tải gói ngôn ngữ. Kết quả dịch tự động có thể sai và cần đối chiếu với câu gốc.")
                }
                Section("Quản lý dữ liệu") {
                    Text("Xóa ứng dụng (không phải gỡ bỏ ứng dụng nhưng giữ lại dữ liệu) sẽ xóa vùng dữ liệu bài học trên thiết bị. Hãy giữ bản gốc trước khi xóa. Bản sao lưu hệ thống, nếu có, được quản lý trong cài đặt iOS.")
                }
                Section("Hỗ trợ") {
                    Text("Trang hỗ trợ công khai trên GitHub. Không đăng video riêng tư, thông tin cá nhân, phụ đề không có quyền chia sẻ hoặc thông tin bí mật.")
                    if let url = URL(string: "https://github.com/nguyenphianhkiet2005-oss/lingua-flow/issues") {
                        Link("Mở trang hỗ trợ", destination: url)
                    }
                }
            }
            .navigationTitle("Quyền riêng tư")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Đóng") { dismiss() }
                        .accessibilityIdentifier("close-information")
                }
            }
        }
    }
}

struct CueTranslationEditor: View {
    let current: String?
    var onBeginEditing: () -> Void = {}
    let commit: (String?, String) throws -> Void
    @State private var editing = false
    @State private var original: String?
    @State private var draft = ""
    @State private var error: String?
    @FocusState private var draftFocused: Bool

    private var didChangeDraft: Bool {
        let cleaned = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        return !cleaned.isEmpty && cleaned != (original ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if editing {
                TextField("Bản dịch tiếng Việt của bạn", text: $draft, axis: .vertical)
                    .lineLimit(2...5).textFieldStyle(.roundedBorder)
                    .focused($draftFocused)
                    .accessibilityIdentifier("cue-translation-input")
                    .onChange(of: draft) { _, value in nativeFixtureDiagnostic("translation editor length=\(value.count)") }
                    .onChange(of: draftFocused) { _, value in nativeFixtureDiagnostic("translation editor focused=\(value)") }
                    .task {
                        // Focus only once the editor is mounted, not while its sheet is changing size.
                        await Task.yield()
                        guard editing, !Task.isCancelled else { return }
                        draftFocused = true
                    }
                if let error { Text(error).font(.footnote).foregroundStyle(.red) }
                HStack {
                    Button("Lưu bản dịch") {
                        do {
                            try commit(original, draft)
                            draftFocused = false
                            editing = false
                            error = nil
                        } catch { self.error = error.localizedDescription }
                    }.buttonStyle(.borderedProminent).frame(minHeight: 44)
                        .disabled(!didChangeDraft)
                        .accessibilityIdentifier("cue-translation-save")
                    Button("Hủy") { draftFocused = false; editing = false; error = nil }
                        .buttonStyle(.bordered).frame(minHeight: 44)
                }
            } else {
                Button(current == nil ? "Thêm nghĩa tiếng Việt" : "Chỉnh nghĩa tiếng Việt") {
                    original = current
                    draft = current ?? ""
                    onBeginEditing()
                    editing = true
                    error = nil
                }.buttonStyle(.bordered).frame(minHeight: 44)
                    .accessibilityIdentifier("cue-translation-edit")
            }
        }
    }
}


struct CueWordPanel: View {
    let cue: Cue
    let notes: [WordNote]
    let translation: String?
    var onBeginEditing: () -> Void = {}
    let commit: (String, WordNote?, String?) throws -> Void
    @State private var expanded = false
    @State private var selectedTerm: String?
    @State private var original: WordNote?
    @State private var meaning = ""
    @State private var error: String?
    @State private var dictionaryOpen = false
    @FocusState private var meaningFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button(expanded ? "Ẩn từ trong câu" : "Tra và lưu từ") {
                meaningFocused = false
                expanded.toggle()
                if expanded { onBeginEditing() }
            }.buttonStyle(.bordered).frame(minHeight: 44)
                .accessibilityIdentifier("cue-word-open")
            if expanded {
                let terms = WordTokens.terms(in: cue.text)
                if terms.isEmpty { Text("Không có từ để tra.") }
                // Keep all word choices in the detail sheet's single vertical
                // scroll surface. The starter's "someone" was unreachable
                // after the fixed action bar reduced the compact viewport;
                // avoid compounding that with a second scroll axis.
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 8)], alignment: .leading, spacing: 8) {
                    ForEach(terms, id: \.self) { term in
                        Button {
                            meaningFocused = false
                            selectedTerm = term
                            original = notes.first { $0.cueID == cue.id && $0.term == term }
                            meaning = original?.meaning ?? ""
                            error = nil
                        } label: {
                            Text(term)
                                .fixedSize(horizontal: false, vertical: true)
                                .frame(maxWidth: .infinity, minHeight: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.bordered)
                        .accessibilityIdentifier("cue-word-" + term)
                    }
                }
                if let term = selectedTerm {
                    Text(term).font(.headline)
                    Text("Ví dụ trong video: " + cue.text).font(.subheadline)
                    if let translation {
                        Text("Bản dịch cả câu (không phải nghĩa riêng của từ)").font(.caption).foregroundStyle(.secondary)
                        Text(translation).font(.subheadline).accessibilityIdentifier("cue-word-context-vi")
                    } else {
                        Text("Chưa có bản dịch cả câu.").font(.caption).foregroundStyle(.secondary)
                    }
                    Button("Tra từ điển hệ thống") {
                        meaningFocused = false
                        if UIReferenceLibraryViewController.dictionaryHasDefinition(forTerm: term) {
                            dictionaryOpen = true
                            error = nil
                        } else {
                            error = "Thiết bị chưa có định nghĩa cho từ này. Bạn có thể tự lưu nghĩa."
                        }
                    }.buttonStyle(.bordered).frame(minHeight: 44)
                    Text("Ngôn ngữ và nội dung từ điển phụ thuộc vào thiết bị. Không phải bản dịch theo ngữ cảnh.")
                        .font(.caption).foregroundStyle(.secondary)
                    // Keep the keyboard-dismiss action in the same row as the
                    // focused editor. On compact phones the keyboard can cover
                    // controls below the field even when the sheet is expanded.
                    HStack(alignment: .top, spacing: 8) {
                        TextField("Nghĩa / ghi chú tiếng Việt (tùy chọn)", text: $meaning, axis: .vertical)
                            .lineLimit(2...4).textFieldStyle(.roundedBorder)
                            .focused($meaningFocused)
                            .accessibilityIdentifier("cue-word-meaning")
                            .onChange(of: meaningFocused) { _, focused in if focused { onBeginEditing() } }
                            .frame(minHeight: 44, alignment: .topLeading)
                        Button { meaningFocused = false } label: {
                            Image(systemName: "keyboard.chevron.compact.down")
                                .frame(minWidth: 44, minHeight: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.bordered)
                        .accessibilityLabel("Xong nhập ghi chú")
                        .accessibilityIdentifier("cue-word-meaning-done")
                    }
                    if let error { Text(error).font(.footnote).foregroundStyle(.red) }
                    HStack {
                        Button(original == nil ? "Lưu từ" : "Cập nhật từ") {
                            meaningFocused = false
                            do {
                                try commit(term, original, meaning)
                                original = WordNote(cueID: cue.id, term: term, meaning: meaning.trimmingCharacters(in: .whitespacesAndNewlines))
                                error = nil
                            } catch { self.error = error.localizedDescription }
                        }.buttonStyle(.borderedProminent).frame(minHeight: 44)
                            .accessibilityIdentifier("cue-word-save")
                        if original != nil {
                            Button("Bỏ lưu") {
                                meaningFocused = false
                                do { try commit(term, original, nil); original = nil; meaning = ""; error = nil }
                                catch { self.error = error.localizedDescription }
                            }.buttonStyle(.bordered).frame(minHeight: 44)
                        }
                    }
                }
            }
        }
        .sheet(isPresented: $dictionaryOpen) {
            if let term = selectedTerm {
                NavigationStack {
                    SystemWordDictionary(term: term)
                        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Đóng") { dictionaryOpen = false } } }
                }
            }
        }
    }
}

// Present the platform's reference UI only for the learner's chosen term.
// No dictionary content is extracted, reproduced, or stored.
struct SystemWordDictionary: UIViewControllerRepresentable {
    let term: String
    func makeUIViewController(context: Context) -> UIReferenceLibraryViewController {
        UIReferenceLibraryViewController(term: term)
    }
    func updateUIViewController(_ uiViewController: UIReferenceLibraryViewController, context: Context) {}
}

struct SavedWordRow: View {
    let note: WordNote
    let cue: Cue
    let translation: String?
    var replayAvailable: Bool = true
    let replay: () -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(note.term).font(.headline).accessibilityIdentifier("review-word-" + note.term)
            Text(note.meaning.isEmpty ? "Chưa ghi nghĩa" : note.meaning)
                .accessibilityIdentifier("review-word-meaning-" + note.term)
            Text(cue.text).font(.subheadline)
            if let translation { Text(translation).foregroundStyle(.primary) }
            Button("Nghe lại câu") { replay() }.frame(minHeight: 44).disabled(!replayAvailable)
        }
    }
}