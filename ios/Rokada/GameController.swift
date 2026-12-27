import UIKit
import WebKit

final class GameController: UIViewController, WKNavigationDelegate {
    private let resources = GameResources()
    let files = FileController()
    private var game: WKWebView!
    private var lightBackground = false
    private var wantsAwake = false
    private let haptics = UIImpactFeedbackGenerator(style: .light)

    override var preferredStatusBarStyle: UIStatusBarStyle {
        lightBackground ? .darkContent : .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "LaunchBackground")
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.setURLSchemeHandler(resources, forURLScheme: "rokada")
        config.userContentController.add(MessageProxy(self), name: "rokada")
        config.userContentController.addUserScript(Bridge.gameScript(profile: files.profile.info))
        config.allowsInlineMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        #if DEBUG && targetEnvironment(simulator)
        if SimulatorCheck.requested { SimulatorCheck.configure(config, self) }
        #endif

        game = WKWebView(frame: .zero, configuration: config)
        game.navigationDelegate = self
        game.isOpaque = false
        game.backgroundColor = .clear
        game.scrollView.backgroundColor = .clear
        game.scrollView.isScrollEnabled = false
        game.scrollView.contentInsetAdjustmentBehavior = .never
        game.scrollView.bounces = false
        game.allowsLinkPreview = false
        game.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(game)
        let safe = view.safeAreaLayoutGuide
        let bottom = game.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        bottom.priority = .defaultHigh
        NSLayoutConstraint.activate([
            game.topAnchor.constraint(equalTo: safe.topAnchor),
            game.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            game.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            game.bottomAnchor.constraint(lessThanOrEqualTo: view.keyboardLayoutGuide.topAnchor),
            bottom
        ])
        let back = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(swipeBack(_:)))
        back.edges = .left
        view.addGestureRecognizer(back)
        files.owner = self
        game.load(URLRequest(url: GameResources.home))
    }

    @objc private func swipeBack(_ gesture: UIScreenEdgePanGestureRecognizer) {
        if gesture.state == .ended && gesture.translation(in: view).x > 64 {
            game.evaluateJavaScript("window.rokadaBack?.()")
        }
    }

    func applyWakePreference() {
        UIApplication.shared.isIdleTimerDisabled =
            wantsAwake && view.window?.windowScene?.activationState == .foregroundActive
    }

    func suspend() {
        game?.evaluateJavaScript("window.rokadaSuspend?.()")
    }

    func handle(_ action: String, value: Any?) {
        switch action {
        case "pulse":
            haptics.impactOccurred(intensity: 0.6)
        case "wake":
            wantsAwake = value as? Bool == true
            applyWakePreference()
        case "bars":
            guard let details = value as? [String: Any], let hex = details["color"] as? String,
                  hex.count == 7, hex.first == "#", let rgb = UInt32(hex.dropFirst(), radix: 16) else { return }
            view.backgroundColor = UIColor(red: CGFloat(rgb >> 16) / 255,
                                           green: CGFloat((rgb >> 8) & 255) / 255,
                                           blue: CGFloat(rgb & 255) / 255, alpha: 1)
            lightBackground = details["light"] as? Bool == true
            setNeedsStatusBarAppearanceUpdate()
        case "share":
            guard let text = value as? String, text.utf8.count <= 262144,
                  presentedViewController == nil else { return }
            let share = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX,
                y: view.bounds.maxY - view.safeAreaInsets.bottom - 50, width: 1, height: 1)
            present(share, animated: true)
        case "restart":
            updateBridge()
            game.reload()
        case "save", "load", "connect", "update", "disconnect":
            files.perform(action, text: value as? String)
        default:
            break
        }
    }

    private func updateBridge() {
        let controller = game.configuration.userContentController
        controller.removeAllUserScripts()
        controller.addUserScript(Bridge.gameScript(profile: files.profile.info))
    }

    func fileResult(_ status: String, contents: String = "") {
        game.callAsyncJavaScript("window.rokadaReceiveFile(status, contents)",
            arguments: ["status": status, "contents": contents], in: nil, in: .page, completionHandler: nil)
    }

    func profileResult(_ status: String) {
        game.callAsyncJavaScript("window.rokadaReceiveProfile(status, info)",
            arguments: ["status": status, "info": files.profile.info], in: nil, in: .page,
            completionHandler: nil)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let allow = GameResources.isLocal(action.request.url) && action.targetFrame?.isMainFrame == true
        decisionHandler(allow ? .allow : .cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        updateBridge()
        game.load(URLRequest(url: GameResources.home))
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        if (error as NSError).code == NSURLErrorCancelled || presentedViewController != nil { return }
        let alert = UIAlertController(title: "Не удалось открыть игру",
            message: "Попробуйте ещё раз. Ваш прогресс сохранён на устройстве.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Попробовать ещё раз", style: .default) { [weak self] _ in
            self?.game.load(URLRequest(url: GameResources.home))
        })
        present(alert, animated: true)
    }
}
