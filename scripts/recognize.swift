import Vision
for i in 4...173 {
 autoreleasepool {
 let target="dist/Bio/ocr/\(i).txt"
 if FileManager.default.fileExists(atPath:target){return}
 let r=VNRecognizeTextRequest()
 r.recognitionLanguages=["zh-Hans","en-US"]
 r.usesLanguageCorrection=false
 do {
 try VNImageRequestHandler(url:URL(fileURLWithPath:"dist/Bio/pages/1-\(i).jpg")).perform([r])
 let rows=(r.results ?? []).compactMap{$0.topCandidates(1).first?.string}
 try rows.joined(separator:"\n").write(toFile:target,atomically:true,encoding:.utf8)
 } catch {print(error)}
 }
}
