import Foundation

struct Cue: Codable, Identifiable, Equatable {
    var id: String
    let start: Double
    let end: Double
    let text: String
}

enum ImportError: LocalizedError {
    case invalidCaption, misaligned, oversized, invalidMedia, captionBeyondMedia, incompleteTranslation, staleTranslation
    var errorDescription: String? {
        switch self {
        case .invalidCaption: return "Không đọc được phụ đề SRT/VTT có mốc thời gian."
        case .misaligned: return "Hai tệp phụ đề phải có cùng số câu và mốc thời gian (chênh tối đa 0,25 giây)."
        case .oversized: return "Tệp phụ đề quá lớn."
        case .invalidMedia: return "Không thể phát tệp video/audio này trên thiết bị."
        case .captionBeyondMedia: return "Mốc phụ đề vượt quá thời lượng video/audio."
        case .incompleteTranslation: return "Bản dịch thiếu câu hoặc còn nguyên tiếng Anh. Phụ đề gốc vẫn được giữ."
        case .staleTranslation: return "Bài học đã thay đổi. Hãy thử dịch lại bài đang mở."
        }
    }
}

enum CaptionParser {
    static func parse(_ data: Data) throws -> [Cue] {
        guard data.count <= 2_000_000 else { throw ImportError.oversized }
        guard let decoded = String(data: data, encoding: .utf8) else { throw ImportError.invalidCaption }
        let normalized = decoded.replacingOccurrences(of: "\u{FEFF}", with: "")
            .replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        var cues: [Cue] = []
        for block in normalized.components(separatedBy: "\n\n") {
            let lines = block.split(separator: "\n").map(String.init)
            guard let index = lines.firstIndex(where: { $0.contains("-->") }) else { continue }
            let pair = lines[index].components(separatedBy: "-->")
            guard pair.count == 2, let start = time(pair[0]), let end = time(pair[1]), end > start,
                  start >= (cues.last?.start ?? 0) else { throw ImportError.invalidCaption }
            let text = lines.dropFirst(index + 1).joined(separator: " ").trimmingCharacters(in: .whitespaces)
            guard !text.isEmpty else { throw ImportError.invalidCaption }
            cues.append(Cue(id: String(cues.count), start: start, end: end, text: text))
        }
        guard !cues.isEmpty else { throw ImportError.invalidCaption }
        return cues
    }

    static func time(_ value: String) -> Double? {
        guard let token = value.split(whereSeparator: \.isWhitespace).first else { return nil }
        let pieces = token.replacingOccurrences(of: ",", with: ".").split(separator: ":")
        guard (2...3).contains(pieces.count), let seconds = Double(pieces.last!), seconds.isFinite,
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

struct Lesson: Codable {
    let mediaName: String
    let title: String
    let english: [Cue]
    var vietnamese: [Cue]
    // Optional for compatibility with previously saved native lessons.
    var translationSource: String? = nil
    var position: Double = 0
    var saved: Set<String> = []
}

enum TranslationResult {
    // No inferred timestamps, source fallback, or silent incomplete translations.
    static func alignedCues(source: [Cue], responses: [(String, String)]) throws -> [Cue] {
        var byID: [String: String] = [:]
        for (id, text) in responses {
            guard byID[id] == nil else { throw ImportError.incompleteTranslation }
            byID[id] = text.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        guard !source.isEmpty, byID.count == source.count else { throw ImportError.incompleteTranslation }
        return try source.map { cue in
            guard let text = byID[cue.id], !text.isEmpty,
                  text.compare(cue.text.trimmingCharacters(in: .whitespacesAndNewlines), options: [.caseInsensitive]) != .orderedSame else {
                throw ImportError.incompleteTranslation
            }
            return Cue(id: cue.id, start: cue.start, end: cue.end, text: text)
        }
    }
}
