// dc-person: tìm người (toàn thân) + khuôn mặt bằng Vision của macOS cho ảnh ref nhân vật Hook Lab (F16).
// Chạy máy, không mạng, không tốn token. Dùng: dc-person <ảnh1> <ảnh2> …
// → JSON [{ "w", "h", "people": [[x, y, w, h, conf]], "faces": [[x, y, w, h, conf]] }, …] theo pixel, gốc trên-trái.
// Ảnh đọc lỗi → { "w": 0, "h": 0, "people": [], "faces": [] }.
import Foundation
import ImageIO
import Vision

let paths = Array(CommandLine.arguments.dropFirst())
guard !paths.isEmpty else {
  FileHandle.standardError.write("usage: dc-person <image>...\n".data(using: .utf8)!)
  exit(2)
}

// Vision: toạ độ chuẩn hoá, gốc dưới-trái → pixel, gốc trên-trái
func box(_ r: CGRect, _ w: Int, _ h: Int, _ conf: Float) -> [Double] {
  let W = Double(w), H = Double(h)
  return [Double(r.minX) * W, (1 - Double(r.maxY)) * H, Double(r.width) * W, Double(r.height) * H, Double(conf)]
}

var out: [[String: Any]] = []
for p in paths {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    out.append(["w": 0, "h": 0, "people": [], "faces": []])
    continue
  }
  let w = img.width, h = img.height
  let handler = VNImageRequestHandler(cgImage: img, options: [:])
  let people = VNDetectHumanRectanglesRequest()
  if #available(macOS 12.0, *) { people.upperBodyOnly = false }
  let faces = VNDetectFaceRectanglesRequest()
  try? handler.perform([people, faces])
  out.append([
    "w": w, "h": h,
    "people": (people.results ?? []).map { box($0.boundingBox, w, h, $0.confidence) },
    "faces": (faces.results ?? []).map { box($0.boundingBox, w, h, $0.confidence) },
  ])
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: out))
