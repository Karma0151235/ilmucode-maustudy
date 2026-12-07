// Free on-device OCR with Apple's Vision framework (macOS). Prints the text of each image, top to bottom.
//   swift tools/ocr.swift page1.png [page2.png …]      (pages are separated by a line with \f)
// Language correction is off so Bahasa Melayu words are not "fixed" into English.
import Foundation
import Vision

for (i, file) in CommandLine.arguments.dropFirst().enumerated() {
  if i > 0 { print("\u{0C}") }
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.usesLanguageCorrection = false
  req.recognitionLanguages = ["en-US"]
  try VNImageRequestHandler(url: URL(fileURLWithPath: file)).perform([req])
  // Group observations into lines by vertical position, then read each line left to right.
  let obs = (req.results ?? []).compactMap { o in o.topCandidates(1).first.map { (box: o.boundingBox, text: $0.string) } }
  var lines: [(y: CGFloat, parts: [(x: CGFloat, text: String)])] = []
  for o in obs.sorted(by: { $0.box.midY > $1.box.midY }) {
    if let k = lines.firstIndex(where: { abs($0.y - o.box.midY) < o.box.height * 0.5 }) { lines[k].parts.append((o.box.minX, o.text)) }
    else { lines.append((o.box.midY, [(o.box.minX, o.text)])) }
  }
  for l in lines { print(l.parts.sorted { $0.x < $1.x }.map { $0.text }.joined(separator: "   ")) }
}
