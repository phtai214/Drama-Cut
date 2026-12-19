// dc-ocr: đọc chữ trên ảnh bằng Vision của macOS, để lấy sub in sẵn trong video (F20). Chạy máy, không mạng.
// Dùng: dc-ocr [--lang=en-US|auto] <ảnh1> <ảnh2> …
// → JSON mảng, mỗi ảnh một mảng dòng { "t": chữ, "b": [x, y, w, h] (0..1, gốc trên-trái), "c": độ tin cậy }.
// Ảnh đọc lỗi → []. Chế độ .accurate: .fast đọc sai nhiều trên sub chữ trắng viền mờ (đo trên Bound by the Blood Pendant).
import Foundation
import ImageIO
import Vision

var args = Array(CommandLine.arguments.dropFirst())
var lang = "en-US"
if let i = args.firstIndex(where: { $0.hasPrefix("--lang=") }) {
  lang = String(args[i].dropFirst("--lang=".count))
  args.remove(at: i)
}
guard !args.isEmpty else {
  FileHandle.standardError.write("usage: dc-ocr [--lang=en-US|auto] <image>...\n".data(using: .utf8)!)
  exit(2)
}

var out: [[[String: Any]]] = []
for p in args {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    out.append([])
    continue
  }
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.usesLanguageCorrection = true
  if lang == "auto" {
    if #available(macOS 13.0, *) { req.automaticallyDetectsLanguage = true }
  } else {
    req.recognitionLanguages = lang.split(separator: ",").map(String.init)
  }
  try? VNImageRequestHandler(cgImage: img, options: [:]).perform([req])
  let lines: [[String: Any]] = (req.results ?? []).compactMap { o in
    guard let c = o.topCandidates(1).first else { return nil }
    let r = o.boundingBox
    return ["t": c.string, "b": [Double(r.minX), 1 - Double(r.maxY), Double(r.width), Double(r.height)], "c": Double(c.confidence)]
  }
  out.append(lines)
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out))
