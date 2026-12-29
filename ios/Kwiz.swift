import SwiftUI
import WebKit
@main struct Kwiz: App {
    var body: some Scene { WindowGroup { Reader().ignoresSafeArea(.container) } }
}
struct Reader: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> QuizController { QuizController() }
    func updateUIViewController(_ controller: QuizController, context: Context) {}
}
final class QuizController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate {
    let entry = Bundle.main.url(forResource:"Kwiz",withExtension:"html")!
    let cloud = URL(string:"https://kwiz.example.invalid/")!
    var browser: WKWebView!
    private let loading = UIView()
    private let spinner = UIActivityIndicatorView(style:.medium)
    private let status = UILabel()
    private let detail = UILabel()
    private let retry = UIButton(type:.system)
    private let local = UIButton(type:.system)
    private var slowLoad: DispatchWorkItem?
    private var timeout: DispatchWorkItem?
    private var generation = 0
    private var lastInsets: String?
    private var requestedLocal = false
    private var showingError = false
    private var pending: URL?
    private var deck:UIView?

    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.applicationNameForUserAgent = (UIDevice.current.userInterfaceIdiom == .pad ? "KwizPad/" : "KwizApp/") + (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "iOS")
        let bridge = try! String(contentsOf:Bundle.main.url(forResource:"bridge",withExtension:"js")!,encoding:.utf8)
        config.userContentController.addUserScript(WKUserScript(source:bridge,injectionTime:.atDocumentEnd,forMainFrameOnly:true))
        let messages = ScriptRelay(self)
        for name in ["exportFile","appearance","studyCloud","kwizReady"] { config.userContentController.add(messages,name:name) }
        if #available(iOS 26.0, *) { config.userContentController.add(messages,name:"kwizNav") }
        browser = WKWebView(frame:.zero, configuration:config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.isOpaque = false
        browser.backgroundColor = .clear
        browser.scrollView.backgroundColor = .clear
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        if #available(iOS 26.0, *) {
            browser.scrollView.topEdgeEffect.isHidden = true
            browser.scrollView.bottomEdgeEffect.isHidden = true
        }
        browser.allowsBackForwardNavigationGestures = true
        let canvas = self.view!
        canvas.backgroundColor = .systemBackground
        loading.backgroundColor = .systemBackground
        for child in [browser!, loading] {
            child.translatesAutoresizingMaskIntoConstraints = false
            canvas.addSubview(child)
            NSLayoutConstraint.activate([
                child.leadingAnchor.constraint(equalTo:canvas.leadingAnchor),
                child.trailingAnchor.constraint(equalTo:canvas.trailingAnchor),
                child.topAnchor.constraint(equalTo:canvas.topAnchor),
                child.bottomAnchor.constraint(equalTo:canvas.bottomAnchor)
            ])
        }
        if #available(iOS 26.0, *) {
            let bar = GlassNavigation(frame:.zero)
            bar.activate = { [weak self] index in
                guard let self, self.trusted(self.browser.url), self.loading.isHidden else { return }
                self.browser.evaluateJavaScript("window.kwizSelectTab?.(\(index))")
            }
            canvas.insertSubview(bar, belowSubview:loading)
            deck = bar
        }
        installLoadingView()
        if cloud.host?.hasSuffix(".invalid") == true { openLocal() } else { openCloud() }
    }

    private func installLoadingView() {
        let mark = UIImageView(image:UIImage(named:"KwizMark"))
        mark.contentMode = .scaleAspectFit
        mark.clipsToBounds = true
        mark.layer.cornerRadius = 16
        mark.layer.cornerCurve = .continuous
        status.font = .preferredFont(forTextStyle:.headline)
        detail.font = .preferredFont(forTextStyle:.subheadline)
        detail.textColor = .secondaryLabel
        for label in [status,detail] {
            label.textAlignment = .center
            label.numberOfLines = 0
            label.adjustsFontForContentSizeCategory = true
        }
        var primary = UIButton.Configuration.filled()
        primary.title = "重新连接"
        primary.cornerStyle = .capsule
        primary.buttonSize = .large
        retry.configuration = primary
        retry.addAction(UIAction { [weak self] _ in self?.openCloud() },for:.touchUpInside)
        local.setTitle("打开本地版",for:.normal)
        local.addAction(UIAction { [weak self] _ in self?.openLocal() },for:.touchUpInside)
        let scroll = UIScrollView()
        scroll.contentInsetAdjustmentBehavior = .never
        scroll.translatesAutoresizingMaskIntoConstraints = false
        let box = UIView()
        box.translatesAutoresizingMaskIntoConstraints = false
        let stack = UIStackView(arrangedSubviews:[mark,status,spinner,detail,retry,local])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        loading.addSubview(scroll)
        scroll.addSubview(box)
        box.addSubview(stack)
        let guide = loading.safeAreaLayoutGuide
        let fit = box.heightAnchor.constraint(equalTo:scroll.frameLayoutGuide.heightAnchor)
        fit.priority = .defaultLow
        NSLayoutConstraint.activate([
            scroll.leftAnchor.constraint(equalTo:guide.leftAnchor),
            scroll.rightAnchor.constraint(equalTo:guide.rightAnchor),
            scroll.topAnchor.constraint(equalTo:guide.topAnchor),
            scroll.bottomAnchor.constraint(equalTo:guide.bottomAnchor),
            box.leftAnchor.constraint(equalTo:scroll.contentLayoutGuide.leftAnchor),
            box.rightAnchor.constraint(equalTo:scroll.contentLayoutGuide.rightAnchor),
            box.topAnchor.constraint(equalTo:scroll.contentLayoutGuide.topAnchor),
            box.bottomAnchor.constraint(equalTo:scroll.contentLayoutGuide.bottomAnchor),
            box.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor),
            fit,
            mark.widthAnchor.constraint(equalToConstant:76),
            mark.heightAnchor.constraint(equalTo:mark.widthAnchor),
            stack.widthAnchor.constraint(lessThanOrEqualToConstant:320),
            stack.widthAnchor.constraint(lessThanOrEqualTo:box.widthAnchor,constant:-48),
            stack.topAnchor.constraint(greaterThanOrEqualTo:box.topAnchor,constant:12),
            stack.centerXAnchor.constraint(equalTo:box.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo:box.centerYAnchor),
            local.heightAnchor.constraint(greaterThanOrEqualToConstant:44),
            retry.widthAnchor.constraint(greaterThanOrEqualToConstant:176)
        ])
    }

    private func beginLoad(localOnly: Bool) {
        generation += 1
        let request = generation
        lastInsets = nil
        slowLoad?.cancel()
        timeout?.cancel()
        let limit = DispatchWorkItem { [weak self] in
            guard let self, self.generation == request, !self.loading.isHidden, !self.showingError else { return }
            self.browser.stopLoading()
            self.failed()
        }
        timeout = limit
        DispatchQueue.main.asyncAfter(deadline:.now()+(localOnly ? 35 : 25),execute:limit)
        requestedLocal = localOnly
        showingError = false
        loading.isHidden = false
        browser.accessibilityElementsHidden = true
        status.text = localOnly ? "正在打开本地题库" : "正在连接 Kwiz"
        spinner.startAnimating()
        retry.isHidden = true
        local.isHidden = true
        detail.isHidden = true
        if localOnly {
            let work = DispatchWorkItem { [weak self] in
                guard let self, self.generation == request, !self.loading.isHidden, !self.showingError else { return }
                self.detail.text = "本地题库仍在准备，可以继续等待或重新连接云端。"
                self.detail.isHidden = false
                self.retry.isHidden = false
            }
            slowLoad = work
            DispatchQueue.main.asyncAfter(deadline:.now()+4,execute:work)
        } else {
            let work = DispatchWorkItem { [weak self] in
                guard let self, self.generation == request, !self.loading.isHidden, !self.showingError, !self.requestedLocal else { return }
                self.detail.text = "连接较慢，可以先练习本地题库。\n本地进度与云端分开保存。"
                self.detail.isHidden = false
                self.local.isHidden = false
            }
            slowLoad = work
            DispatchQueue.main.asyncAfter(deadline:.now()+2.5,execute:work)
        }
    }
    private func openCloud() {
        beginLoad(localOnly:false)
        browser.load(URLRequest(url:cloud,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:18))
    }
    private func openLocal() {
        beginLoad(localOnly:true)
        browser.loadFileURL(entry,allowingReadAccessTo:entry.deletingLastPathComponent())
    }
    private func failed() {
        slowLoad?.cancel()
        timeout?.cancel()
        showingError = true
        browser.accessibilityElementsHidden = true
        loading.isHidden = false
        spinner.stopAnimating()
        status.text = requestedLocal ? "暂时无法打开本地版" : "暂时连不上私人云"
        detail.text = requestedLocal ? "请重试本地版，或重新连接云端。" : "请检查网络后重试，也可以先练习本地题库。\n本地进度与云端分开保存。"
        detail.isHidden = false
        retry.isHidden = false
        local.isHidden = false
        UIAccessibility.post(notification:.screenChanged,argument:status)
    }
    private func trusted(_ url: URL?) -> Bool {
        guard let url else { return false }
        return (url.isFileURL && url.standardizedFileURL.path == entry.standardizedFileURL.path)
            || (url.scheme == "https" && url.host == cloud.host && (url.port ?? 443) == 443 && url.path == "/")
    }
    private func navigationFailed(_ error: Error) {
        let cause = error as NSError
        if cause.domain == NSURLErrorDomain && cause.code == NSURLErrorCancelled { return }
        if showingError { return }
        failed()
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        navigationFailed(error)
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        navigationFailed(error)
    }
    func webView(_ view: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse,
           http.statusCode != 200 || http.mimeType != "text/html" {
            decisionHandler(.cancel)
            failed()
            return
        }
        decisionHandler(.allow)
    }
    func webView(_ view: WKWebView, createWebViewWith config: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if trusted(action.request.url) { view.load(action.request) }
        return nil
    }
    func webView(_ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard trusted(frame.request.url), presentedViewController == nil else { completionHandler(false); return }
        let alert = UIAlertController(title:"Kwiz",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"取消", style:.cancel){ _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title:"确认", style:.default){ _ in completionHandler(true) })
        present(alert,animated:true)
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if #available(iOS 26.0, *) { (deck as? GlassNavigation)?.position() }
        updateInsets()
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        if loading.isHidden {
            // Login and logout trigger a document reload without a native button tap.
            beginLoad(localOnly:webView.url?.isFileURL ?? requestedLocal)
        }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let finished=webView.url, trusted(finished) else { failed(); return }
        guard !loading.isHidden, finished.isFileURL == requestedLocal else { return }
        let request=generation
        webView.evaluateJavaScript("typeof render === 'function' && !!document.getElementById('app')") { [weak self] value,_ in
            guard let self, self.generation == request, finished == self.browser.url, !self.loading.isHidden else { return }
            guard value as? Bool == true else { self.failed(); return }
            self.showPage(finished)
        }
    }
    private func showPage(_ url: URL) {
        guard trusted(url), url == browser.url, requestedLocal == url.isFileURL, !loading.isHidden else { return }
        slowLoad?.cancel()
        timeout?.cancel()
        spinner.stopAnimating()
        browser.accessibilityElementsHidden = false
        showingError = false
        loading.isHidden = true
        updateInsets()
    }
    private func updateInsets() {
        guard loading.isHidden, let window = view.window, let browser else { return }
        var insets = window.safeAreaInsets
        if #available(iOS 26.0, *), traitCollection.userInterfaceIdiom == .pad {
            // On a floating iPad window the traffic lights can extend below the
            // ordinary safe area. Reserve their height without narrowing the quiz.
            let adapted = window.edgeInsets(for:.safeArea(cornerAdaptation:.vertical))
            insets.top = max(insets.top, adapted.top)
        }
        let values = [insets.top, insets.right, insets.bottom, insets.left].map { String(Double($0)) }.joined(separator:",")
        guard lastInsets != values else { return }
        lastInsets = values
        browser.evaluateJavaScript("window.kwizInsets?.([" + values + "])")
    }
    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        let allowed = trusted(url)
        decisionHandler(allowed ? .allow : .cancel)
        if !allowed && action.targetFrame?.isMainFrame == true && !loading.isHidden { failed() }
    }
    func webViewWebContentProcessDidTerminate(_ view:WKWebView) { if requestedLocal { openLocal() } else { openCloud() } }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame, trusted(message.frameInfo.request.url) else { return }
        if message.name == "kwizReady", let url=message.frameInfo.request.url {
            showPage(url)
            return
        }
        if message.name == "kwizNav", #available(iOS 26.0, *), let info=message.body as? [String:Any] {
            (deck as? GlassNavigation)?.apply(info)
            return
        }
        if message.name == "studyCloud" {
            if message.frameInfo.request.url?.isFileURL == true { openCloud() }
            else { openLocal() }
            return
        }
        if message.name == "appearance", let theme = message.body as? String {
            view.window?.overrideUserInterfaceStyle = theme == "dark" ? .dark : theme == "light" ? .light : .unspecified
            return
        }
        guard pending == nil, let file = message.body as? [String:String],
              let name = file["name"], name == (name as NSString).lastPathComponent,
              ["json","csv","md","xlsx"].contains((name as NSString).pathExtension),
              let encoded = file["data"], let bytes = Data(base64Encoded:encoded) else { return }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
            let url = folder.appendingPathComponent(name)
            try bytes.write(to:url,options:.atomic)
            let picker = UIDocumentPickerViewController(forExporting:[url],asCopy:true)
            picker.delegate = self
            pending = folder
            present(picker,animated:true)
        } catch {
            browser.evaluateJavaScript("notify('无法导出，请检查剩余空间')")
        }
    }
    func documentPickerWasCancelled(_ controller:UIDocumentPickerViewController) {
        if let dir = pending { try? FileManager.default.removeItem(at:dir) }
        pending = nil
    }
    func documentPicker(_ controller:UIDocumentPickerViewController,didPickDocumentsAt urls:[URL]) {
        documentPickerWasCancelled(controller)
        browser.evaluateJavaScript("notify('文件已导出')")
    }
}

// WKUserContentController retains its handlers for as long as the web view lives.
private final class ScriptRelay: NSObject, WKScriptMessageHandler {
    weak var receiver: QuizController?
    init(_ receiver:QuizController) { self.receiver = receiver }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        receiver?.userContentController(controller,didReceive:message)
    }
}
