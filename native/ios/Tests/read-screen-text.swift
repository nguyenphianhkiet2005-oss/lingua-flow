// OCR only the three original starter screenshots exported by the simulator.
import Foundation
import Vision
import ImageIO

let paths = Array(CommandLine.arguments.dropFirst())
guard paths.count == 3 else {
    throw NSError(domain: "StarterScreenshotOCR", code: 1)
}
var texts: [String] = []
for path in paths {
    let url = URL(fileURLWithPath: path)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        throw NSError(domain: "StarterScreenshotOCR", code: 2)
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    let handler = VNImageRequestHandler(cgImage: image, options: [:])
    try handler.perform([request])
    texts.append((request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n"))
}
let data = try JSONEncoder().encode(texts)
FileHandle.standardOutput.write(data)
