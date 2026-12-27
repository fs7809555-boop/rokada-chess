import Foundation
import WebKit

/// Serve the immutable game bundle without a server, network or file URL privileges.
final class GameResources: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "rokada://localhost/index.html")!
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)
    private var active = Set<ObjectIdentifier>()
    private let queue = DispatchQueue(label: "dev.rokada.assets", qos: .userInitiated)
    private let mime = [
        "js": "text/javascript", "css": "text/css", "html": "text/html",
        "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp",
        "wasm": "application/wasm", "txt": "text/plain", "json": "application/json",
        "woff2": "font/woff2"
    ]

    static func isLocal(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == home.scheme && url.host == home.host && url.port == nil &&
            url.user == nil && url.password == nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, Self.isLocal(url), task.request.httpMethod == "GET" else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let path = url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let type = mime[file.pathExtension],
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                  headerFields: ["Content-Type": type, "Access-Control-Allow-Origin": "*",
                                 "X-Content-Type-Options": "nosniff"]) else {
            task.didFailWithError(URLError(.noPermissionsToReadFile))
            return
        }
        let id = ObjectIdentifier(task)
        active.insert(id)
        queue.async { [weak self] in
            let bytes = try? Data(contentsOf: file, options: .mappedIfSafe)
            DispatchQueue.main.async {
                guard let self, self.active.remove(id) != nil else { return }
                guard let bytes else {
                    task.didFailWithError(URLError(.fileDoesNotExist))
                    return
                }
                task.didReceive(response)
                task.didReceive(bytes)
                task.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        active.remove(ObjectIdentifier(task))
    }
}
