#if DEBUG && targetEnvironment(simulator)
import WebKit
import UIKit

/// Only compiled for Debug on the Apple simulator. The test drives the bundled
/// UI, snapshots actual app screens and records the engine response on disk.
final class SimulatorCheck: NSObject, WKScriptMessageHandler {
    static let requested = ProcessInfo.processInfo.arguments.contains("--rokada-check")
    private static let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]

    static func configure(_ config: WKWebViewConfiguration, _ owner: GameController) {
        let controller = config.userContentController
        let check = SimulatorCheck()
        controller.add(check, name: "check")
        let resume = ProcessInfo.processInfo.arguments.contains("--resume")
        let testFile = docs.appendingPathComponent("Smoke.js")
        guard let source = try? String(contentsOf: testFile, encoding: .utf8) else {
            check.report("fail", "No test script")
            return
        }
        let script = "window.rokadaCheckResume = " + String(resume) + ";\n" + source
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        check.report("launched", resume ? "warm" : "cold")
        check.testFiles()
    }

    private func testFiles() {
        let defaults = UserDefaults(suiteName: "dev.rokada.simulatorcheck")!
        let profile = ProfileFile(defaults: defaults)
        let file = Self.docs.appendingPathComponent("test-profile.json")
        do {
            profile.disconnect()
            let data = try ProfileFile.compact(Data("{\"name\":\"Шахматы\"}".utf8))
            try data.write(to: file)
            try profile.link(file, expected: data)
            let next = try ProfileFile.compact(Data("{\"name\":\"Проверка\",\"ok\":true}".utf8))
            try profile.write(next)
            if try ProfileFile.read(file) != next { throw ProfileFile.Problem.invalid }
            try next.write(to: Self.docs.appendingPathComponent("test-compressed.json"))
            try data.write(to: file)
            do {
                try profile.write(next)
                throw ProfileFile.Problem.invalid
            } catch ProfileFile.Problem.changed {
                guard try ProfileFile.read(file) == data else { throw ProfileFile.Problem.invalid }
            }
            profile.disconnect()
            report("profile", "linked, updated, protected external edit")
        } catch { report("fail", "Profile: \(error)") }
    }

    private func report(_ stage: String, _ detail: String) {
        guard stage.range(of: "^[a-z0-9-]+$", options: .regularExpression) != nil else { return }
        let target = Self.docs.appendingPathComponent(stage + ".txt")
        try? detail.write(to: target, atomically: true, encoding: .utf8)
        NSLog("Rokada [%@] %@", stage, detail)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: String], let stage = body["stage"] else { return }
        report(stage, body["detail"] ?? "")
    }
}
#endif
