// dc-faces: nhận diện khuôn mặt bằng Vision của macOS (chạy máy, không mạng, không tốn token) cho contact sheet.
// Dùng: dc-faces <cột> <hàng> <ảnh1> <ảnh2> …  → JSON [[diện tích mặt lớn nhất của từng ô 0..1, …], …]
// (mỗi ảnh một mảng cột×hàng, đọc trái→phải, trên→dưới; 0 = không thấy mặt). Ảnh đọc lỗi → mảng rỗng.
// Quét từng ô bằng regionOfInterest: cả tấm sheet thì mặt quá nhỏ, Vision bỏ sót.
import Foundation
import ImageIO
import Vision

let args = Array(CommandLine.arguments.dropFirst())
guard args.count >= 3, let cols = Int(args[0]), let rows = Int(args[1]), cols > 0, rows > 0 else {
  FileHandle.standardError.write("usage: dc-faces <cols> <rows> <image>...\n".data(using: .utf8)!)
  exit(2)
}

var result: [[Double]] = []
for path in args.dropFirst(2) {
  let url = URL(fileURLWithPath: path)
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
    result.append([])
    continue
  }
  let handler = VNImageRequestHandler(cgImage: image, options: [:])
  var cells: [Double] = []
  for i in 0..<(cols * rows) {
    let col = i % cols
    let row = i / cols
    let request = VNDetectFaceRectanglesRequest()
    // Vision: gốc toạ độ ở góc dưới-trái
    request.regionOfInterest = CGRect(x: Double(col) / Double(cols), y: 1 - Double(row + 1) / Double(rows), width: 1 / Double(cols), height: 1 / Double(rows))
    try? handler.perform([request])
    let area = (request.results ?? []).map { Double($0.boundingBox.width * $0.boundingBox.height) }.max() ?? 0
    cells.append(area)
  }
  result.append(cells)
}
let data = try JSONSerialization.data(withJSONObject: result)
FileHandle.standardOutput.write(data)
