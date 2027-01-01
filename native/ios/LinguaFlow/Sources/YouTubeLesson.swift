import Foundation


// Keep the official embedded player at least 200 × 200 points; switch a
// portrait tablet to stacked study instead of treating it as a desktop.
enum YouTubeStudyMode: Equatable {
    case playback, prepareCaptions, readCaptions, savedReview
    var usesPlayer: Bool { self == .playback }
    var startsSavedOnly: Bool { self == .savedReview }
}

struct YouTubeStudyLayout {
    let sideBySide: Bool
    let playerWidth: Double
    let playerHeight: Double
    var canEmbed: Bool { playerWidth >= 200 && playerHeight >= 200 }

    init(width: Double, height: Double) {
        sideBySide = width >= 700 && width > height
        playerWidth = max(0, sideBySide ? width * 0.48 : width)
        let videoBudget = max(0, height * (sideBySide ? 0.65 : 0.42))
        playerHeight = min(max(0, height), max(200, min(playerWidth * 9 / 16, videoBudget)))
    }
}

enum YouTubeImportError: LocalizedError {
    case invalidLink, playlistOnly, captionsAlreadyExist, noEnglish, invalidDuration, storageUnavailable
    var errorDescription: String? {
        switch self {
        case .invalidLink: return "Hãy dán liên kết HTTPS của một video YouTube hợp lệ."
        case .playlistOnly: return "Hãy mở một video trong playlist rồi sao chép liên kết video; chưa nhập cả playlist."
        case .captionsAlreadyExist: return "Bài này đã có phụ đề. Không ghi đè phụ đề hoặc câu đã lưu."
        case .noEnglish: return "Hãy thêm phụ đề Anh trước."
        case .invalidDuration: return "Mốc phụ đề vượt thời lượng video. Hãy kiểm tra đúng phiên bản video."
        case .storageUnavailable: return "Không lưu được thư viện YouTube. Dữ liệu cũ vẫn được giữ."
        }
    }
}

enum YouTubeLink {
    static let maximumSharedInputBytes = 4096

    // Do not select the first of several clipboard items or display an
    // unbounded draft. Keep the original single input for learner correction;
    // URL authority and ambiguity are still checked on explicit Open.
    static func pastedText(_ values: [String]) throws -> String {
        guard values.count == 1, let value = values.first,
              value.utf8.count <= maximumSharedInputBytes,
              !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw YouTubeImportError.invalidLink
        }
        return value
    }

    static func validID(_ value: String) -> Bool {
        value.utf8.count == 11 && value.utf8.allSatisfy {
            (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 95
        }
    }
    // Share/copy from another app may include a title above the URL.
    // Accept exactly one URL token, then apply the same strict host/ID checks.
    // Never guess which link the learner intended when several are present.
    static func sharedVideoID(_ input: String) throws -> String {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.utf8.count <= maximumSharedInputBytes else { throw YouTubeImportError.invalidLink }
        let tokens = trimmed.split(whereSeparator: { $0.isWhitespace })
        if tokens.count <= 1 { return try videoID(trimmed) }
        let links = tokens.filter { $0.lowercased().contains("://") }
        guard links.count == 1 else { throw YouTubeImportError.invalidLink }
        return try videoID(String(links[0]))
    }
    static func videoID(_ input: String) throws -> String {
        guard let url = URLComponents(string: input.trimmingCharacters(in: .whitespacesAndNewlines)),
              url.scheme?.lowercased() == "https", url.user == nil, url.password == nil, url.port == nil,
              let host = url.host?.lowercased() else { throw YouTubeImportError.invalidLink }
        let parts = url.path.split(separator: "/").map(String.init)
        let query = url.queryItems ?? []
        let candidate: String?
        if host == "youtu.be", parts.count == 1 { candidate = parts[0] }
        else if ["youtube.com", "www.youtube.com", "m.youtube.com"].contains(host) {
            if parts == ["playlist"] { throw YouTubeImportError.playlistOnly }
            if parts == ["watch"] {
                let ids = query.filter { $0.name == "v" }
                if ids.isEmpty && query.contains(where: { $0.name == "list" }) { throw YouTubeImportError.playlistOnly }
                candidate = ids.count == 1 ? ids[0].value : nil
            } else if parts.count == 2 && ["shorts", "embed", "live"].contains(parts[0]) { candidate = parts[1] }
            else { candidate = nil }
        } else { candidate = nil }
        guard let candidate, validID(candidate) else { throw YouTubeImportError.invalidLink }
        return candidate
    }
}

// This accepts only values delivered by a user-initiated system paste.
// Bound the draft before displaying it; do not silently discard extra items.
enum CaptionClipboardDraft {
    // A system paste result can arrive after an intervening edit/clear.
    // An empty editor alone is not proof that the original request is current.
    static func canAccept(request: UUID, current: UUID, text: String) -> Bool {
        request == current && text.isEmpty
    }

    static func validatedText(_ values: [String]) throws -> String {
        guard values.count == 1, let value = values.first else { throw ImportError.invalidCaption }
        guard value.utf8.count <= CaptionParser.maximumBytes else { throw ImportError.oversized }
        guard !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw ImportError.invalidCaption
        }
        return value
    }
}

struct YouTubeLesson: Codable, Equatable, EditableTranslations, WordNotebook {
    let videoID: String
    var english: [Cue] = []
    var vietnamese: [Cue] = []
    // Optional for existing source-only and imported-caption shelves.
    var translationSource: String? = nil
    var translationEdits: [String: String]? = nil
    var wordNotes: [WordNote]? = nil
    var position: Double = 0
    var saved: Set<String> = []
    var watchURL: URL? { URL(string: "https://www.youtube.com/watch?v=" + videoID) }
    // No new stored state: reopening a source-only shelf still offers
    // preparation, while an imported bilingual shelf offers full reading.
    var offlineStudyMode: YouTubeStudyMode {
        !english.isEmpty && !vietnamese.isEmpty ? .readCaptions : .prepareCaptions
    }
    // Existing shelves can contain empty/source-only lessons. Display offline
    // review only for actual saved cues or notes tied to a retained cue.
    var hasSavedReview: Bool {
        let ids = Set(english.map(\.id))
        return !saved.isDisjoint(with: ids) || (wordNotes ?? []).contains { ids.contains($0.cueID) }
    }

    mutating func attach(_ cues: [Cue], vietnamese target: Bool, duration: Double?) throws {
        guard !cues.isEmpty else { throw ImportError.invalidCaption }
        if let duration, duration > 0, cues.contains(where: { !Self.canPlay($0, duration: duration) }) {
            throw YouTubeImportError.invalidDuration
        }
        if target {
            guard !english.isEmpty else { throw YouTubeImportError.noEnglish }
            guard vietnamese.isEmpty else { throw YouTubeImportError.captionsAlreadyExist }
            vietnamese = try ProvidedCaptionTrack.matching(source: english, target: cues)
            translationSource = nil
        } else {
            guard english.isEmpty else { throw YouTubeImportError.captionsAlreadyExist }
            english = cues
        }
    }
    // A stored timed track may have been supplied before the official player
    // reported duration. Retain learner text and notes, but do not treat an
    // impossible interval as synchronized or send playback commands for it.
    static func canPlay(_ cue: Cue, duration: Double?) -> Bool {
        guard let duration, duration.isFinite, duration > 0,
              cue.start.isFinite, cue.end.isFinite else { return false }
        return cue.start >= 0 && cue.start < duration && cue.end > cue.start &&
            cue.end <= duration + 0.25
    }

    func active(at time: Double) -> Cue? {
        english.first { $0.start <= time && time < $0.end }
    }

    func playableCue(at time: Double, duration: Double?) -> Cue? {
        guard time.isFinite, let duration, time >= 0, time < duration,
              let cue = active(at: time), Self.canPlay(cue, duration: duration) else { return nil }
        return cue
    }
}

struct YouTubeShelf: Codable {
    var lessons: [String: YouTubeLesson] = [:]
    var currentID: String?
    mutating func open(_ id: String) throws {
        guard YouTubeLink.validID(id) else { throw YouTubeImportError.invalidLink }
        if lessons[id] == nil { lessons[id] = YouTubeLesson(videoID: id) }
        currentID = id
    }
    // Learner explicitly supplies timed text they may use. Parse and validate
    // before modifying the shelf; keep the original track and learner progress.
    mutating func attachPastedCaption(videoID: String, text: String, target: Bool, duration: Double?) throws {
        guard currentID == videoID, var next = lessons[videoID] else { throw ImportError.staleTranslation }
        guard text.utf8.count <= CaptionParser.maximumBytes else { throw ImportError.oversized }
        let cues = try CaptionParser.parse(Data(text.utf8))
        try next.attach(cues, vietnamese: target, duration: duration)
        lessons[videoID] = next
    }
    // A Files callback carries the original video and track. Reject a stale
    // request before even opening the document; never overwrite another lesson.
    mutating func attachCaptionFile(videoID: String, url: URL, target: Bool, duration: Double?) throws {
        guard currentID == videoID, var next = lessons[videoID] else { throw ImportError.staleTranslation }
        let cues = try CaptionParser.readFile(url)
        try next.attach(cues, vietnamese: target, duration: duration)
        lessons[videoID] = next
    }
    // Apply against the latest shelf, never against a snapshot taken before translation.
    // This preserves recently saved cues/position and rejects stale or manual-caption races.
    mutating func applyDeviceTranslation(videoID: String, source: [Cue], responses: [(String, String)]) throws {
        guard currentID == videoID, var next = lessons[videoID],
              next.english == source, next.vietnamese.isEmpty else { throw ImportError.staleTranslation }
        next.vietnamese = try TranslationResult.alignedCues(source: source, responses: responses)
        next.translationSource = "apple-device"
        lessons[videoID] = next
    }
    // The bookmark belongs to the exact selected video and retained timed cue.
    // Work against the latest shelf so saving cannot roll back a translation,
    // note, or position written since the transcript row was rendered.
    mutating func toggleSavedCue(videoID: String, cue: Cue) throws {
        guard currentID == videoID, var next = lessons[videoID],
              next.english.contains(cue) else { throw ImportError.staleTranslation }
        if next.saved.contains(cue.id) { next.saved.remove(cue.id) }
        else { next.saved.insert(cue.id) }
        lessons[videoID] = next
    }
    mutating func editTranslation(videoID: String, cue: Cue, expected: String?, text: String) throws {
        guard currentID == videoID, var next = lessons[videoID] else { throw ImportError.staleTranslation }
        try next.editTranslation(cue: cue, expected: expected, text: text)
        lessons[videoID] = next
    }
    mutating func setWordNote(videoID: String, cue: Cue, term: String, expected: WordNote?, meaning: String?) throws {
        guard currentID == videoID, var next = lessons[videoID] else { throw ImportError.staleTranslation }
        try next.setWordNote(cue: cue, term: term, expected: expected, meaning: meaning)
        lessons[videoID] = next
    }
    var current: YouTubeLesson? { currentID.flatMap { lessons[$0] } }
}