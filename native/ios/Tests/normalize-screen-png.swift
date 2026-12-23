// Normalize only the orientation metadata of a real simulator screenshot.
// Keep its original pixel count, no crop, overlay, or rescale.
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}
guard CommandLine.arguments.count == 3 else { fail("Usage: normalize-screen-png.swift INPUT OUTPUT") }
let sourceURL = URL(fileURLWithPath: CommandLine.arguments[1])
let targetURL = URL(fileURLWithPath: CommandLine.arguments[2])
guard let source = CGImageSourceCreateWithURL(sourceURL as CFURL, nil),
      let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let w = props[kCGImagePropertyPixelWidth] as? Int,
      let h = props[kCGImagePropertyPixelHeight] as? Int,
      let orientation = props[kCGImagePropertyOrientation] as? Int,
      [3, 6, 8].contains(orientation) else { fail("No supported explicit orientation metadata") }
let options: [CFString: Any] = [
    kCGImageSourceCreateThumbnailFromImageAlways: true,
    kCGImageSourceCreateThumbnailWithTransform: true,
    kCGImageSourceThumbnailMaxPixelSize: max(w, h)
]
let swapped = orientation == 6 || orientation == 8
guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
      image.width == (swapped ? h : w), image.height == (swapped ? w : h),
      let output = CGImageDestinationCreateWithURL(targetURL as CFURL, UTType.png.identifier as CFString, 1, nil)
else { fail("Orientation conversion did not preserve native pixel dimensions") }
CGImageDestinationAddImage(output, image, nil)
guard CGImageDestinationFinalize(output) else { fail("Could not write normalized PNG") }
print("SCREEN_ORIENTATION_NORMALIZED \(w)x\(h) orientation=\(orientation) -> \(image.width)x\(image.height)")
