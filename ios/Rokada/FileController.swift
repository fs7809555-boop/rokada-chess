import UIKit
import UniformTypeIdentifiers

/// The system picker grants access to the selected document only.
final class FileController: NSObject, UIDocumentPickerDelegate {
    weak var owner: GameController?
    let profile = ProfileFile()
    private let queue = DispatchQueue(label: "dev.rokada.profile", qos: .utility)

    private enum Pending {
        case load
        case save(URL)
        case link(URL, Data)

        func cleanUp() {
            switch self {
            case .load: break
            case let .save(url), let .link(url, _):
                try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            }
        }
        var isLink: Bool {
            if case .link = self { return true }
            return false
        }
    }
    private var pending: Pending?

    func perform(_ action: String, text: String?) {
        if action == "disconnect" {
            profile.disconnect()
            queue.async { [profile] in profile.disconnect() }
            return
        }
        if action == "load" {
            show(UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: true), for: .load)
            return
        }
        let linked = action == "connect" || action == "update"
        guard let text, !text.isEmpty, text.utf8.count <= ProfileFile.maxBytes else {
            complete("error", linked: linked)
            return
        }
        let task = UIApplication.shared.beginBackgroundTask(withName: "Сохранение Рокады")
        queue.async { [weak self] in
            defer {
                DispatchQueue.main.async {
                    if task != .invalid { UIApplication.shared.endBackgroundTask(task) }
                }
            }
            guard let self else { return }
            do {
                let plain = Data(text.utf8)
                let bytes = linked ? try ProfileFile.compact(plain) : plain
                if action == "update" {
                    try self.profile.write(bytes)
                    DispatchQueue.main.async { self.complete("saved", linked: true) }
                    return
                }
                let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let date = DateFormatter()
                date.locale = Locale(identifier: "en_US_POSIX")
                date.dateFormat = "yyyy-MM-dd"
                let name = linked ? "rokada-profile.json" : "rokada-" + date.string(from: Date()) + ".json"
                let target = folder.appendingPathComponent(name)
                try bytes.write(to: target, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                DispatchQueue.main.async {
                    // Moving rather than copying the linked file returns an editable security-scoped URL.
                    let picker = UIDocumentPickerViewController(forExporting: [target], asCopy: !linked)
                    self.show(picker, for: linked ? .link(target, bytes) : .save(target))
                }
            } catch {
                var status = "error"
                if case ProfileFile.Problem.changed = error { status = "changed" }
                if action == "update" { self.profile.markFailure(status) }
                let result = status
                DispatchQueue.main.async { self.complete(result, linked: linked) }
            }
        }
    }

    private func show(_ picker: UIDocumentPickerViewController, for operation: Pending) {
        guard let owner, owner.presentedViewController == nil, pending == nil else {
            operation.cleanUp()
            complete("error", linked: operation.isLink)
            return
        }
        pending = operation
        picker.delegate = self
        picker.allowsMultipleSelection = false
        owner.present(picker, animated: true)
    }

    private func complete(_ status: String, linked: Bool) {
        if linked { owner?.profileResult(status) } else { owner?.fileResult(status) }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        guard let operation = pending else { return }
        pending = nil
        operation.cleanUp()
        complete("cancel", linked: operation.isLink)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let operation = pending else { return }
        pending = nil
        queue.async { [weak self] in
            defer { operation.cleanUp() }
            guard let self else { return }
            do {
                switch operation {
                case .save:
                    DispatchQueue.main.async { self.complete("saved", linked: false) }
                case let .link(_, bytes):
                    guard let url = urls.first else { throw ProfileFile.Problem.invalid }
                    try self.profile.link(url, expected: bytes)
                    DispatchQueue.main.async { self.complete("saved", linked: true) }
                case .load:
                    guard let url = urls.first, let text = String(data: try ProfileFile.read(url), encoding: .utf8)
                    else { throw ProfileFile.Problem.invalid }
                    DispatchQueue.main.async { self.owner?.fileResult("ready", contents: text) }
                }
            } catch {
                DispatchQueue.main.async { self.complete("error", linked: operation.isLink) }
            }
        }
    }
}
