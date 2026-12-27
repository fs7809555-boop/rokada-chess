import Foundation
import CryptoKit
import zlib

/// An optional link to exactly one user-chosen JSON document. Persist the
/// bookmark locally. A backup never contains the bookmark or the chat.
final class ProfileFile {
    static let maxBytes = 6 * 1024 * 1024
    enum Problem: Error { case invalid, changed }
    private let defaults: UserDefaults
    private let key = "dev.rokada.profileDocument"

    init(defaults: UserDefaults = .standard) { self.defaults = defaults }
    private var record: [String: Any]? { defaults.dictionary(forKey: key) }

    var info: [String: Any] {
        let saved = record
        return ["enabled": saved != nil, "at": saved?["at"] as? Double ?? 0,
                "bytes": saved?["bytes"] as? Int ?? 0, "name": saved?["name"] as? String ?? "",
                "error": saved?["error"] as? String ?? ""]
    }

    func disconnect() { defaults.removeObject(forKey: key) }

    func markFailure(_ status: String) {
        guard var value = record else { return }
        value["error"] = status
        defaults.set(value, forKey: key)
    }

    static func read(_ url: URL) throws -> Data {
        guard let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
              size > 0, size <= maxBytes else { throw Problem.invalid }
        let bytes = try Data(contentsOf: url)
        guard bytes.count <= maxBytes else { throw Problem.invalid }
        return bytes
    }

    // Same gzip + base64 wrapper as the Android app and Safari. zlib writes
    // both the gzip header and the trailing checksum with windowBits = 31.
    static func compact(_ json: Data) throws -> Data {
        guard !json.isEmpty, json.count <= maxBytes else { throw Problem.invalid }
        var stream = z_stream()
        let result = deflateInit2_(&stream, Z_DEFAULT_COMPRESSION, Z_DEFLATED, 31, 8,
                                   Z_DEFAULT_STRATEGY, ZLIB_VERSION, Int32(MemoryLayout<z_stream>.size))
        guard result == Z_OK else { throw Problem.invalid }
        defer { deflateEnd(&stream) }
        let capacity = Int(deflateBound(&stream, uLong(json.count)))
        var bytes = Data(count: capacity)
        let code = json.withUnsafeBytes { (input: UnsafeRawBufferPointer) -> Int32 in
            bytes.withUnsafeMutableBytes { (output: UnsafeMutableRawBufferPointer) -> Int32 in
                stream.next_in = UnsafeMutablePointer(mutating: input.bindMemory(to: Bytef.self).baseAddress)
                stream.avail_in = uInt(input.count)
                stream.next_out = output.bindMemory(to: Bytef.self).baseAddress
                stream.avail_out = uInt(output.count)
                return deflate(&stream, Z_FINISH)
            }
        }
        guard code == Z_STREAM_END else { throw Problem.invalid }
        bytes.count = Int(stream.total_out)
        let data = try JSONSerialization.data(withJSONObject: [
            "app": "Rokada", "format": 2, "codec": "gzip+base64", "data": bytes.base64EncodedString()
        ], options: .withoutEscapingSlashes)
        guard data.count <= maxBytes else { throw Problem.invalid }
        return data
    }

    private func remember(_ url: URL, bookmark: Data, contents: Data) {
        defaults.set(["bookmark": bookmark, "name": url.lastPathComponent,
                      "at": Date().timeIntervalSince1970 * 1000, "bytes": contents.count,
                      "digest": Data(SHA256.hash(data: contents)), "error": ""], forKey: key)
    }

    func link(_ url: URL, expected: Data) throws {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard try Self.read(url) == expected else { throw Problem.changed }
        let bookmark = try url.bookmarkData(options: .minimalBookmark, includingResourceValuesForKeys: nil,
                                            relativeTo: nil)
        remember(url, bookmark: bookmark, contents: expected)
    }

    func write(_ data: Data) throws {
        guard let saved = record, let bookmark = saved["bookmark"] as? Data,
              let expected = saved["digest"] as? Data else { throw Problem.invalid }
        var stale = false
        let file = try URL(resolvingBookmarkData: bookmark, options: .withoutUI,
                           relativeTo: nil, bookmarkDataIsStale: &stale)
        let scoped = file.startAccessingSecurityScopedResource()
        defer { if scoped { file.stopAccessingSecurityScopedResource() } }
        var coordinationError: NSError?
        var written = false
        var issue: Error?
        let coordinator = NSFileCoordinator(filePresenter: nil)
        coordinator.coordinate(writingItemAt: file, options: .forReplacing, error: &coordinationError) { url in
            do {
                guard Data(SHA256.hash(data: try Self.read(url))) == expected else { throw Problem.changed }
                try data.write(to: url, options: .atomic)
                written = true
            } catch { issue = error }
        }
        if let issue { throw issue }
        if let coordinationError { throw coordinationError }
        guard written else { throw Problem.invalid }
        let refreshed = try? file.bookmarkData(options: .minimalBookmark, includingResourceValuesForKeys: nil,
                                               relativeTo: nil)
        remember(file, bookmark: refreshed ?? bookmark, contents: data)
    }
}
