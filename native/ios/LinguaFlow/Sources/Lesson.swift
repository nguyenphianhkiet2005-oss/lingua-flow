import Foundation

struct Cue: Codable, Identifiable, Equatable {
    var id: String
    let start: Double
    let end: Double
    let text: String

    // Deliberate paused inspection, not playback/loop start. Leave time for
    // a video frame after a caption boundary without skipping short cues.
    var pausedStudyPosition: Double { start + min(0.12, (end - start) / 2) }
}

// Bind an asynchronous Files handoff to the exact learner draft or lesson
// that requested it. A stale callback cannot replace a newer draft/track.
struct LocalDocumentRequest: Identifiable, Equatable {
    enum Target: Equatable {
        case media(previous: URL?, source: [Cue])
        case english(draft: URL, source: [Cue])
        case vietnamese(draft: URL, source: [Cue])
        case lessonVietnamese(mediaName: String, source: [Cue])
    }
    let id = UUID()
    let target: Target
    var kind: Int {
        switch target {
        case .media: return 0
        case .english: return 1
        case .vietnamese: return 2
        case .lessonVietnamese: return 3
        }
    }
    func matches(draft: URL?, source: [Cue], lesson: Lesson?) -> Bool {
        switch target {
        case let .media(previous, expected):
            return draft == previous && source == expected
        case let .english(expectedDraft, expected), let .vietnamese(expectedDraft, expected):
            return draft == expectedDraft && source == expected
        case let .lessonVietnamese(name, expected):
            return lesson?.mediaName == name && lesson?.english == expected && lesson?.vietnamese.isEmpty == true
        }
    }
}

// UIKit can dismiss its cover before delivering a selected URL. Presentation
// state is not callback identity. A new request supersedes the old one; a
// selection or cancellation consumes its own token exactly once.
struct LocalDocumentHandoff {
    private var pendingID: UUID?
    mutating func begin(_ request: LocalDocumentRequest) { pendingID = request.id }
    mutating func finish(_ request: LocalDocumentRequest) -> Bool {
        guard pendingID == request.id else { return false }
        pendingID = nil
        return true
    }
}

enum ImportError: LocalizedError {
    case invalidCaption, misaligned, oversized, invalidMedia, mediaInspectionTimedOut, captionBeyondMedia, incompleteTranslation, changedDecimal, changedClock, staleTranslation
    var errorDescription: String? {
        switch self {
        case .invalidCaption: return "Không đọc được phụ đề SRT/VTT có mốc thời gian."
        case .misaligned: return "Hai phụ đề phải khớp mốc thời gian. Có thể ghép các đoạn Việt liên tục nằm trọn và phủ hết một câu Anh; không thể tự chia hoặc đoán câu bị lệch mốc."
        case .oversized: return "Tệp phụ đề quá lớn."
        case .invalidMedia: return "Không thể phát tệp video/audio này trên thiết bị."
        case .mediaInspectionTimedOut: return "Kiểm tra tệp quá lâu. Hãy thử lại hoặc chọn tệp đã tải về thiết bị."
        case .captionBeyondMedia: return "Mốc phụ đề vượt quá thời lượng video/audio."
        case .incompleteTranslation: return "Bản dịch thiếu câu hoặc còn nguyên tiếng Anh. Phụ đề gốc vẫn được giữ."
        case .changedDecimal: return "Bản dịch tự động không giữ rõ số thập phân. Phụ đề gốc và tiến độ vẫn được giữ. Bạn có thể thử lại hoặc tự bổ sung bản dịch."
        case .changedClock: return "Chưa xác minh được giờ ghi rõ sáng/tối trong bản dịch tự động. Phụ đề gốc và tiến độ vẫn được giữ; bạn có thể tự bổ sung bản dịch."
        case .staleTranslation: return "Bài học đã thay đổi. Hãy thử dịch lại bài đang mở."
        }
    }
}

// An explicit cancel/retry is a new request, even if the lesson is unchanged.
// The platform provider can finish late after a download or cancellation.
struct TranslationRequestGate {
    private(set) var active: UUID?
    var isBusy: Bool { active != nil }

    @discardableResult
    mutating func begin() -> UUID? {
        guard active == nil else { return nil }
        let token = UUID()
        active = token
        return token
    }

    func contains(_ token: UUID) -> Bool { active == token }

    @discardableResult
    mutating func finish(_ token: UUID) -> Bool {
        guard contains(token) else { return false }
        active = nil
        return true
    }

    mutating func cancel() { active = nil }
}

enum CaptionParser {
    static let maximumBytes = 2_000_000

    // Call while the document picker's security-scoped access is held.
    // Do not load an arbitrary Files document into memory before checking size.
    static func readFile(_ url: URL) throws -> [Cue] {
        guard url.isFileURL, try url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else {
            throw ImportError.invalidCaption
        }
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        var data = Data()
        while data.count <= maximumBytes {
            let remaining = maximumBytes + 1 - data.count
            guard let chunk = try handle.read(upToCount: min(65_536, remaining)), !chunk.isEmpty else { break }
            data.append(chunk)
            if data.count > maximumBytes { throw ImportError.oversized }
        }
        return try parse(data)
    }

    static func parse(_ data: Data) throws -> [Cue] {
        guard data.count <= maximumBytes else { throw ImportError.oversized }
        guard let decoded = String(data: data, encoding: .utf8) else { throw ImportError.invalidCaption }
        // A BOM is allowed at the beginning, not inside learner caption text.
        let input = decoded.hasPrefix("\u{FEFF}") ? String(decoded.dropFirst()) : decoded
        let normalized = input.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        var blocks: [[String]] = []
        var block: [String] = []
        for raw in normalized.components(separatedBy: "\n") {
            let line = raw.trimmingCharacters(in: .whitespaces)
            if line.isEmpty {
                if !block.isEmpty { blocks.append(block); block = [] }
            } else {
                block.append(line)
            }
        }
        if !block.isEmpty { blocks.append(block) }

        let first = blocks.first?.first ?? ""
        let webVTT = first == "WEBVTT" || first.hasPrefix("WEBVTT ") || first.hasPrefix("WEBVTT\t")
        if webVTT {
            // Segment timestamp maps require a media timeline conversion not
            // supported by this file importer. Never silently use wrong times.
            guard let header = blocks.first,
                  !header.contains(where: { $0.contains("-->") || $0.uppercased().hasPrefix("X-TIMESTAMP-MAP") })
            else { throw ImportError.invalidCaption }
            blocks.removeFirst()
        }
        var cues: [Cue] = []
        for lines in blocks {
            guard let first = lines.first else { continue }
            if webVTT && (first == "NOTE" || first.hasPrefix("NOTE ") || first.hasPrefix("NOTE\t")) { continue }
            if webVTT && (first == "STYLE" || first == "REGION") {
                guard cues.isEmpty else { throw ImportError.invalidCaption }
                continue
            }
            // A timing line can be preceded by a single cue identifier. Reject
            // missing separators/malformed later blocks rather than importing
            // only a silently truncated subset of the file.
            guard let index = lines.firstIndex(where: { $0.contains("-->") }), index <= 1 else {
                throw ImportError.invalidCaption
            }
            for textLine in lines.dropFirst(index + 1) where textLine.contains("-->") {
                let parts = textLine.components(separatedBy: "-->")
                // WebVTT forbids an arrow in payload; SRT may contain a
                // literal technical arrow, but not a second real timing line.
                if webVTT || parts.contains(where: { time($0) != nil }) { throw ImportError.invalidCaption }
            }
            let pair = lines[index].components(separatedBy: "-->")
            guard pair.count == 2, let start = time(pair[0]), let end = time(pair[1]), end > start,
                  start >= (cues.last?.start ?? 0) else { throw ImportError.invalidCaption }
            let payload = lines.dropFirst(index + 1).joined(separator: " ")
            let text = plainCaption(payload).trimmingCharacters(in: .whitespaces)
            guard !text.isEmpty else { throw ImportError.invalidCaption }
            cues.append(Cue(id: String(cues.count), start: start, end: end, text: text))
        }
        guard !cues.isEmpty else { throw ImportError.invalidCaption }
        return cues
    }

    private static func plainCaption(_ value: String) -> String {
        // Recognized caption formatting only; preserve literal unknown angle
        // bracket text and comparisons. Decode ampersand last, once.
        let markup = #"</?(?:b|i|u|c(?:\.[^\s<>]+)*|v|lang|ruby|rt)(?:\s+[^<>]*)?>|<(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}>"#
        var text = value.replacingOccurrences(of: markup, with: "", options: [.regularExpression, .caseInsensitive])
        for (entity, decoded) in [("&lt;", "<"), ("&gt;", ">"), ("&nbsp;", " "), ("&lrm;", "\u{200E}"),
                                  ("&rlm;", "\u{200F}"), ("&amp;", "&")] {
            text = text.replacingOccurrences(of: entity, with: decoded)
        }
        return text
    }

    static func time(_ value: String) -> Double? {
        guard let token = value.split(whereSeparator: \.isWhitespace).first else { return nil }
        let pieces = token.replacingOccurrences(of: ",", with: ".").split(separator: ":", omittingEmptySubsequences: false)
        guard (2...3).contains(pieces.count),
              let secondsToken = pieces.last,
              String(secondsToken).range(of: #"^[0-9]{1,2}(?:\.[0-9]{1,3})?$"#, options: .regularExpression) != nil,
              let seconds = Double(secondsToken), seconds.isFinite,
              seconds >= 0, seconds < 60, let minutes = Int(pieces[pieces.count - 2]),
              (0..<60).contains(minutes) else { return nil }
        let hours = pieces.count == 3 ? Int(pieces[0]) : 0
        guard let hours, (0...999).contains(hours) else { return nil }
        return Double(hours * 3600 + minutes * 60) + seconds
    }

    static func aligned(_ english: [Cue], _ vietnamese: [Cue]) -> Bool {
        !english.isEmpty && english.count == vietnamese.count && zip(english, vietnamese).allSatisfy {
            abs($0.0.start - $0.1.start) <= 0.25 && abs($0.0.end - $0.1.end) <= 0.25
        }
    }
}

// Publisher/learner captions may split one English cue into several Vietnamese
// cues. Never guess, divide a translation, discard a cue or shift its words to
// another English interval. Only accept a complete, contiguous partition of
// each English interval for regrouping; keep the established 1:1 tolerance.
enum ProvidedCaptionTrack {
    static func matching(source: [Cue], target: [Cue]) throws -> [Cue] {
        guard !source.isEmpty, !target.isEmpty else { throw ImportError.misaligned }
        if CaptionParser.aligned(source, target) {
            // Pair by time/order but key by the source ID (including ASR IDs).
            return zip(source, target).map { en, vi in
                Cue(id: en.id, start: vi.start, end: vi.end, text: vi.text)
            }
        }
        let epsilon = 0.0001 // only floating-point round-off, not a timeline shift
        func same(_ a: Double, _ b: Double) -> Bool { abs(a - b) <= epsilon }
        func valid(_ cues: [Cue]) -> Bool {
            var priorEnd = 0.0
            for cue in cues {
                guard cue.start.isFinite, cue.end.isFinite, cue.start >= 0,
                      cue.end > cue.start, cue.start + epsilon >= priorEnd,
                      !cue.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return false }
                priorEnd = cue.end
            }
            return true
        }
        guard valid(source), valid(target) else { throw ImportError.misaligned }
        var cursor = 0
        var paired: [Cue] = []
        for en in source {
            var end = en.start
            var pieces: [String] = []
            while cursor < target.count, end < en.end, !same(end, en.end) {
                let vi = target[cursor]
                guard same(vi.start, end), vi.end <= en.end + epsilon else {
                    throw ImportError.misaligned
                }
                pieces.append(vi.text)
                end = vi.end
                cursor += 1
            }
            guard !pieces.isEmpty, same(end, en.end) else { throw ImportError.misaligned }
            paired.append(Cue(id: en.id, start: en.start, end: en.end,
                              text: pieces.joined(separator: " ")))
        }
        guard cursor == target.count else { throw ImportError.misaligned }
        return paired
    }
}


struct Lesson: Codable, EditableTranslations, WordNotebook {
    let mediaName: String
    let title: String
    let english: [Cue]
    var vietnamese: [Cue]
    // Optional for compatibility with previously saved native lessons.
    var translationSource: String? = nil
    var englishSource: String? = nil
    var translationEdits: [String: String]? = nil
    var wordNotes: [WordNote]? = nil
    var position: Double = 0
    var saved: Set<String> = []
}

enum TranslationResult {
    // Source echoes may change case, apostrophe style, punctuation or wrapping
    // without translating any words. Keep accents (Vietnamese meaning can depend
    // on them); this is a narrow source-echo check, not a language detector.
    private static func lexicalKey(_ text: String) -> String {
        text.precomposedStringWithCanonicalMapping.lowercased().unicodeScalars
            .filter { CharacterSet.alphanumerics.contains($0) || CharacterSet.nonBaseCharacters.contains($0) }
            .map { String($0) }.joined()
    }

    static func hasDistinctContent(_ target: String, from source: String) -> Bool {
        let targetKey = lexicalKey(target)
        return !targetKey.isEmpty && targetKey != lexicalKey(source)
    }

    // A narrow safety check, not semantic validation: explicit English decimal
    // numerals should survive in the Vietnamese track. Accept comma/period,
    // redundant zeros and common negative markers. Grouped numerals, spelled-out
    // quantities and unit conversions require human review, not guessed values.
    private static let englishDecimals = try! NSRegularExpression(
        pattern: #"(?<![\p{L}\p{N}.,])(?:(minus|negative|[-−])\s*)?([0-9]+\.[0-9]+)(?![0-9]|[.,][0-9])"#,
        options: [.caseInsensitive])
    private static let vietnameseDecimals = try! NSRegularExpression(
        pattern: #"(?<![\p{L}\p{N}.,])(?:(âm|[-−])\s*)?([0-9]+[.,][0-9]+)(?![0-9]|[.,][0-9])"#,
        options: [.caseInsensitive])

    private static func decimalValues(_ text: String, using regex: NSRegularExpression) -> [String] {
        regex.matches(in: text, range: NSRange(text.startIndex..., in: text)).compactMap { match in
            guard let range = Range(match.range(at: 2), in: text) else { return nil }
            let parts = text[range].replacingOccurrences(of: ",", with: ".").split(separator: ".")
            guard parts.count == 2 else { return nil }
            let whole = String(parts[0].drop(while: { $0 == "0" }))
            let fraction = String(parts[1].reversed().drop(while: { $0 == "0" }).reversed())
            let negative = match.range(at: 1).location != NSNotFound && (!whole.isEmpty || !fraction.isEmpty)
            return (negative ? "-" : "") + (whole.isEmpty ? "0" : whole) + "." + fraction
        }.sorted()
    }

    // Verify only explicit numeric English AM/PM clock references. A cue
    // containing an unmarked colon number (ratio, duration, ambiguous time)
    // is outside this narrow guard. Do not infer a daypart or spelled numerals.
    private static let englishClocks = try! NSRegularExpression(
        pattern: #"(?<![\p{L}\p{N}:])([0-9]{1,2}):([0-9]{2})(?:\s*([ap]\.?m\.?))?(?![\p{L}\p{N}:])"#,
        options: [.caseInsensitive])
    private static let vietnameseClocks = try! NSRegularExpression(
        pattern: #"(?<![\p{L}\p{N}:])([0-9]{1,2})\s*(?::|h|giờ)\s*([0-9]{1,2})(?:\s*phút)?(?:\s*(sáng|chiều|tối|trưa|[ap]\.?m\.?))?(?![\p{L}\p{N}:])"#,
        options: [.caseInsensitive])

    private static func clockMinutes(_ text: String, source: Bool) -> [Int]? {
        let regex = source ? englishClocks : vietnameseClocks
        var result: [Int] = []
        for match in regex.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
            guard let hourRange = Range(match.range(at: 1), in: text),
                  let minuteRange = Range(match.range(at: 2), in: text),
                  let hour = Int(text[hourRange]), let minute = Int(text[minuteRange]),
                  (0...59).contains(minute) else { return nil }
            let daypart = Range(match.range(at: 3), in: text).map {
                text[$0].lowercased().replacingOccurrences(of: ".", with: "")
            }
            let normalizedHour: Int
            switch daypart {
            case "am", "sáng":
                guard (1...12).contains(hour) else { return nil }
                normalizedHour = hour % 12
            case "pm", "chiều", "tối":
                guard (1...12).contains(hour) else { return nil }
                normalizedHour = hour % 12 + 12
            case "trưa":
                guard hour == 12 else { return nil }
                normalizedHour = 12
            case nil:
                guard !source, (0...23).contains(hour) else { return nil }
                normalizedHour = hour
            default: return nil
            }
            result.append(normalizedHour * 60 + minute)
        }
        // Keep sequence, not a multiset: swapping departure and arrival
        // times within the same sentence is a meaning-changing error.
        return result
    }

    // No inferred timestamps, source fallback, or silent incomplete translations.
    static func alignedCues(source: [Cue], responses: [(String, String)]) throws -> [Cue] {
        var byID: [String: String] = [:]
        for (id, text) in responses {
            guard byID[id] == nil else { throw ImportError.incompleteTranslation }
            byID[id] = text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        guard !source.isEmpty, byID.count == source.count else { throw ImportError.incompleteTranslation }
        return try source.map { cue in
            guard let text = byID[cue.id], hasDistinctContent(text, from: cue.text) else {
                throw ImportError.incompleteTranslation
            }
            let expectedDecimals = decimalValues(cue.text, using: englishDecimals)
            if !expectedDecimals.isEmpty,
               expectedDecimals != decimalValues(text, using: vietnameseDecimals) {
                throw ImportError.changedDecimal
            }
            if let expectedClocks = clockMinutes(cue.text, source: true), !expectedClocks.isEmpty,
               clockMinutes(text, source: false) != expectedClocks {
                throw ImportError.changedClock
            }
            return Cue(id: cue.id, start: cue.start, end: cue.end, text: text)
        }
    }
}

// User corrections are independent of the imported/model caption track, so an
// English-only lesson can gain individual translations without fabricating a
// complete Vietnamese track. Later paired import/model results cannot erase edits.
protocol EditableTranslations {
    var english: [Cue] { get }
    var vietnamese: [Cue] { get }
    var translationSource: String? { get }
    var translationEdits: [String: String]? { get set }
}
extension EditableTranslations {
    func translationText(for cue: Cue) -> String? {
        translationEdits?[cue.id] ?? vietnamese.first(where: { $0.id == cue.id })?.text
    }
    func translationLabel(for cue: Cue) -> String {
        if translationEdits?[cue.id] != nil { return "Bản dịch do bạn chỉnh — chưa xác minh" }
        if translationText(for: cue) == nil { return "Chưa có bản dịch tiếng Việt" }
        if translationSource == "bundled-authored" { return "Phụ đề soạn sẵn của LinguaFlow" }
        return translationSource == "apple-device" ? "Bản dịch tự động — có thể sai nghĩa" : "Phụ đề do người học cung cấp"
    }
    mutating func editTranslation(cue: Cue, expected: String?, text: String) throws {
        guard english.contains(cue), translationText(for: cue) == expected else { throw ImportError.staleTranslation }
        let cleaned = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard cleaned.count <= 4000, TranslationResult.hasDistinctContent(cleaned, from: cue.text)
        else { throw ImportError.incompleteTranslation }
        // Saving unchanged text must not invent a learner correction or
        // change imported/generated provenance.
        if let expected, cleaned == expected.trimmingCharacters(in: .whitespacesAndNewlines) { return }
        var edits = translationEdits ?? [:]
        edits[cue.id] = cleaned
        translationEdits = edits
    }
}

// Preserve the actual caption context and timestamp; identical terms in different
// cues remain distinct. Optional storage decodes all older native lesson files.
struct WordNote: Codable, Equatable, Identifiable {
    let cueID: String
    let term: String
    var meaning: String
    var id: String { cueID + ":" + term }
}

enum WordTokens {
    static func terms(in text: String) -> [String] {
        // Letter sequences with inner apostrophes/hyphens; no timestamps or punctuation.
        let regex = try! NSRegularExpression(pattern: #"\p{L}+(?:['’\-]\p{L}+)*"#)
        var seen = Set<String>()
        return regex.matches(in: text, range: NSRange(text.startIndex..., in: text)).compactMap { match in
            guard let range = Range(match.range, in: text) else { return nil }
            let term = text[range].lowercased().replacingOccurrences(of: "’", with: "'")
            return term.count <= 80 && seen.insert(term).inserted ? term : nil
        }
    }
}

protocol WordNotebook {
    var english: [Cue] { get }
    var wordNotes: [WordNote]? { get set }
}
extension WordNotebook {
    func wordNote(cue: Cue, term: String) -> WordNote? {
        wordNotes?.first { $0.cueID == cue.id && $0.term == term }
    }
    mutating func setWordNote(cue: Cue, term: String, expected: WordNote?, meaning: String?) throws {
        guard english.contains(cue), WordTokens.terms(in: cue.text).contains(term),
              wordNote(cue: cue, term: term) == expected else { throw ImportError.staleTranslation }
        var next = wordNotes ?? []
        next.removeAll { $0.cueID == cue.id && $0.term == term }
        if let meaning {
            let clean = meaning.trimmingCharacters(in: .whitespacesAndNewlines)
            guard clean.count <= 1000 else { throw ImportError.oversized }
            next.append(WordNote(cueID: cue.id, term: term, meaning: clean))
        }
        wordNotes = next
    }
}


// Converts final on-device recognizer segments into bounded study cues. No
// invented timing, silent fallback, or partial transcript is saved.
struct RecognizedWord {
    let text: String
    let start: Double
    let duration: Double
}
enum SpeechCaptionError: LocalizedError {
    case unavailable, denied, authorizationTimedOut, invalidDuration, invalidTiming, audioPreparationTimedOut, timedOut, recognitionFailed
    case serviceInterrupted, assetsMissing, dictationDisabled, noSpeech

    // Apple documents these domain/code pairs; unfamiliar errors stay generic.
    // Never surface raw provider messages (they may contain private information).
    // https://developer.apple.com/documentation/speech/sfspeechrecognitiontask/error
    static func providerFailure(_ error: NSError) -> SpeechCaptionError {
        switch (error.domain, error.code) {
        case ("kAFAssistantErrorDomain", 1101), ("kAFAssistantErrorDomain", 1107): return .serviceInterrupted
        case ("kAFAssistantErrorDomain", 1110): return .noSpeech
        case ("kAFAssistantErrorDomain", 1700): return .denied
        case ("kLSRErrorDomain", 102): return .assetsMissing
        case ("kLSRErrorDomain", 201): return .dictationDisabled
        default: return .recognitionFailed
        }
    }
    var errorDescription: String? {
        switch self {
        case .unavailable: return "Nhận dạng tiếng Anh tại chỗ chưa khả dụng. Hãy nhập SRT/VTT."
        case .denied: return "Bạn chưa cấp quyền nhận dạng giọng nói. Có thể nhập SRT/VTT."
        case .authorizationTimedOut: return "Chưa nhận được phản hồi về quyền nhận dạng giọng nói. Hãy kiểm tra Cài đặt hoặc nhập SRT/VTT."
        case .invalidDuration: return "Hãy chọn audio/video có tiếng Anh dài tối đa 60 giây hoặc nhập SRT/VTT."
        case .audioPreparationTimedOut: return "Chuẩn bị âm thanh quá lâu. Hãy thử lại hoặc nhập SRT/VTT."
        case .invalidTiming: return "Không nhận được lời nói có mốc thời gian đáng tin cậy. Hãy nhập SRT/VTT."
        case .timedOut: return "Nhận dạng quá lâu. Hãy thử lại hoặc nhập SRT/VTT."
        case .recognitionFailed: return "Không thể nhận dạng tiếng Anh trên thiết bị. Hãy thử lại hoặc nhập phụ đề SRT/VTT."
        case .serviceInterrupted: return "Dịch vụ nhận dạng trên thiết bị bị gián đoạn. Hãy thử lại hoặc nhập SRT/VTT."
        case .assetsMissing: return "Thiết bị chưa có dữ liệu nhận dạng tiếng Anh tại chỗ. Hãy nhập SRT/VTT hoặc thử lại khi thiết bị hỗ trợ."
        case .dictationDisabled: return "Nhận dạng giọng nói chưa khả dụng trong Cài đặt hệ thống. Bạn có thể nhập SRT/VTT."
        case .noSpeech: return "Không nhận được lời nói tiếng Anh. Hãy chọn tệp có giọng nói rõ hơn hoặc nhập SRT/VTT."
        }
    }
}
enum SpeechCaptions {
    static func cues(_ words: [RecognizedWord], mediaDuration: Double) throws -> [Cue] {
        guard mediaDuration.isFinite, mediaDuration > 0, mediaDuration <= 60,
              !words.isEmpty else { throw SpeechCaptionError.invalidDuration }
        var result: [Cue] = []
        var group: [String] = []
        var start = 0.0, end = 0.0
        func flush() {
            guard !group.isEmpty else { return }
            result.append(Cue(id: String(result.count), start: start, end: end, text: group.joined(separator: " ")))
            group = []
        }
        for word in words {
            let text = word.text.trimmingCharacters(in: .whitespacesAndNewlines)
            let nextEnd = word.start + word.duration
            guard !text.isEmpty, word.start.isFinite, word.duration.isFinite,
                  word.start >= 0, word.duration > 0, nextEnd <= mediaDuration + 0.05,
                  word.start >= end - 0.05 else { throw SpeechCaptionError.invalidTiming }
            if !group.isEmpty && (word.start - end >= 0.6 || nextEnd - start > 6 || group.count >= 12) {
                flush()
            }
            if group.isEmpty { start = word.start }
            end = min(nextEnd, mediaDuration)
            guard end > start else { throw SpeechCaptionError.invalidTiming }
            group.append(text)
            if text.last.map({ ".!?".contains($0) }) == true { flush() }
        }
        flush()
        return result
    }
}
// Retain only the latest local seek until AVPlayerItem reports ready; stale
// readiness notifications must never dispatch a request for another lesson.
struct PlaybackSeekIntent: Equatable {
    let generation: Int
    let seconds: Double
    let autoplay: Bool
    let persistOnArrival: Bool
}
struct PlaybackSeekQueue {
    private var pending: PlaybackSeekIntent?
    mutating func replace(_ intent: PlaybackSeekIntent) { pending = intent }
    mutating func clear() { pending = nil }
    mutating func takeIfReady(_ ready: Bool, generation: Int) -> PlaybackSeekIntent? {
        guard ready, let intent = pending, intent.generation == generation else { return nil }
        pending = nil
        return intent
    }
}
