import SwiftUI
import UIKit
import WebKit
import UniformTypeIdentifiers

@MainActor
final class YouTubePlayerController: NSObject, ObservableObject, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    struct Sample: Equatable {
        let videoID: String
        let time: Double
        let duration: Double
        let state: Int
    }
    struct RateInfo: Equatable {
        let rates: [Double]
        let current: Double
    }
    @Published private(set) var rateInfo: RateInfo?
    @Published private(set) var sample: Sample?
    @Published private(set) var ready = false
    @Published private(set) var message: String?
    // Separate from player readiness: a recovered clock must not erase a failed
    // learner action before the learner can read the warning.
    @Published private(set) var commandFailure: UUID?
    private(set) var loadedID: String?
    weak var webView: WKWebView?

    func attach(_ web: WKWebView) {
        webView = web
        loadedID = nil
    }
    func load(id: String, position: Double) {
        guard let webView, loadedID != id, YouTubeLink.validID(id) else { return }
        loadedID = id
        sample = nil
        rateInfo = nil
        ready = false
        message = nil
        commandFailure = nil
        // YouTube requires HTTPS + actual installed app bundle identifier as Referer.
        guard let bundle = Bundle.main.bundleIdentifier,
              bundle.range(of: "^[A-Za-z0-9.-]+$", options: .regularExpression) != nil,
              let base = URL(string: "https://" + bundle),
              let templateURL = Bundle.main.url(forResource: "YouTubePlayer", withExtension: "html"),
              let template = try? String(contentsOf: templateURL, encoding: .utf8) else {
            message = "Không thể mở player."; return
        }
        let start = position.isFinite ? Int(min(max(0, position), 86400)) : 0
        let html = template.replacingOccurrences(of: "__VIDEO_ID__", with: id)
            .replacingOccurrences(of: "__ORIGIN__", with: base.absoluteString)
            .replacingOccurrences(of: "__START__", with: String(start))
        webView.loadHTMLString(html, baseURL: base)
    }

    var canRetry: Bool { !ready && message != nil }

    // A retry replaces the WebView rather than reloading its document: queued
    // messages for the same video from the old view must not affect the new one.
    @discardableResult
    func prepareRetry() -> Bool {
        guard canRetry else { return false }
        closePlayer()
        return true
    }

    // Leaving a lesson invalidates its clock immediately, before SwiftUI
    // dismantles the view. Late messages cannot revive the old player.
    func closePlayer() {
        pause()
        webView = nil
        loadedID = nil
        sample = nil
        rateInfo = nil
        ready = false
        message = nil
        commandFailure = nil
    }

    func seek(_ seconds: Double, cueEnd: Double) {
        guard ready, seconds.isFinite, cueEnd.isFinite, seconds >= 0, seconds <= 86400, cueEnd > seconds else { return }
        commandFailure = nil
        webView?.evaluateJavaScript("studySeek(\(seconds), \(cueEnd))")
    }
    func hold(_ seconds: Double, cueEnd: Double) {
        guard ready, seconds.isFinite, cueEnd.isFinite, seconds >= 0, seconds <= 86400, cueEnd > seconds else { return }
        commandFailure = nil
        webView?.evaluateJavaScript("studyHold(\(seconds), \(cueEnd))")
    }
    func repeatFrom(_ seconds: Double, cueEnd: Double) {
        guard ready, seconds.isFinite, cueEnd.isFinite, seconds >= 0, seconds <= 86400, cueEnd > seconds else { return }
        commandFailure = nil
        webView?.evaluateJavaScript("studyRepeat(\(seconds), \(cueEnd))")
    }
    func pause() { webView?.evaluateJavaScript("studyPause()") }
    func speed(_ rate: Double) {
        guard ready, sample != nil, rate.isFinite, rateInfo?.rates.contains(rate) == true else { return }
        commandFailure = nil
        webView?.evaluateJavaScript("studyRate(\(rate))")
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "studyPlayer", message.frameInfo.isMainFrame, message.webView === webView,
              let body = message.body as? [String: Any], let id = body["videoID"] as? String,
              id == loadedID, let event = body["event"] as? String else { return }
        switch event {
        case "ready": ready = true; self.message = nil
        case "time":
            guard let time = body["time"] as? Double, let duration = body["duration"] as? Double,
                  let state = body["state"] as? Int, time.isFinite, duration.isFinite,
                  time >= 0, duration > 0, time <= duration + 1 else { return }
            if self.message != nil { self.message = nil }
            ready = true
            let next = Sample(videoID: id, time: time, duration: duration, state: state)
            if sample != next { sample = next }
        case "rateInfo":
            // The iframe confirms the actual rate, never the requested value.
            if let rates = body["rates"] as? [Double], let current = body["current"] as? Double,
               current.isFinite, (0.25...4).contains(current) {
                let usable = Array(Set(rates.filter { $0.isFinite && (0.25...4).contains($0) })).sorted()
                let next = RateInfo(rates: usable, current: current)
                if rateInfo != next { rateInfo = next }
            } else if rateInfo != nil { rateInfo = nil }
        case "sampleUnavailable":
            // Temporary uncertainty is not a fatal player error. Suppress
            // the old cue and progress sample until valid time arrives again.
            sample = nil
            rateInfo = nil
        case "commandFailed":
            recordCommandFailure()
        case "differentVideo":
            ready = false
            sample = nil
            rateInfo = nil
            self.message = "Video đã đổi trong player. Mở lại bài đúng video để dùng phụ đề."
        case "error":
            ready = false
            sample = nil
            rateInfo = nil
            let code = body["code"] as? Int ?? -1
            self.message = "YouTube không phát được video (\(code)). Hãy thử mở trên YouTube hoặc chọn video khác."
        case "networkError": ready = false; sample = nil; rateInfo = nil; self.message = "Không kết nối được với YouTube."
        case "loadingTimeout": ready = false; sample = nil; rateInfo = nil; self.message = "YouTube chưa phản hồi. Kiểm tra mạng rồi thử lại."
        case "autoplayBlocked": self.message = "Chạm nút phát trực tiếp trong player."
        default: break
        }
    }
    // Keep the failure distinct from a transient clock gap and notify the
    // study view even if SwiftUI coalesces a new valid sample with this one.
    func recordCommandFailure() {
        sample = nil
        rateInfo = nil
        commandFailure = UUID()
    }

    // Leave official controls intact. User-clicked external links open in their browser.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if navigationAction.targetFrame == nil, navigationAction.navigationType == .linkActivated,
           let url = navigationAction.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.targetFrame?.isMainFrame == true, navigationAction.navigationType == .linkActivated,
           let url = navigationAction.request.url, url.scheme == "https" {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        } else { decisionHandler(.allow) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard self.webView === webView else { return }
        ready = false; sample = nil; rateInfo = nil; message = "Player đã dừng. Hãy thử lại video."
    }
}

struct OfficialYouTubePlayer: UIViewRepresentable {
    @ObservedObject var controller: YouTubePlayerController
    let id: String
    let position: Double
    var accessibilitySuppressed = false
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all
        config.userContentController.add(controller, name: "studyPlayer")
        let web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = controller
        web.navigationDelegate = controller
        web.scrollView.isScrollEnabled = false
        web.accessibilityElementsHidden = accessibilitySuppressed
        controller.attach(web)
        // Do not publish ObservableObject changes synchronously during SwiftUI update.
        DispatchQueue.main.async { if controller.webView === web { controller.load(id: id, position: position) } }
        return web
    }
    func updateUIView(_ web: WKWebView, context: Context) {
        if web.accessibilityElementsHidden != accessibilitySuppressed {
            web.accessibilityElementsHidden = accessibilitySuppressed
        }
        if controller.loadedID != id {
            DispatchQueue.main.async { if controller.webView === web { controller.load(id: id, position: position) } }
        }
    }
    func makeCoordinator() -> YouTubePlayerController { controller }
    static func dismantleUIView(_ web: WKWebView, coordinator: YouTubePlayerController) {
        web.evaluateJavaScript("studyPause()")
        web.configuration.userContentController.removeScriptMessageHandler(forName: "studyPlayer")
        web.stopLoading()
    }
}

// A real UIKit paste control with a strongly retained target. The SwiftUI
// PasteButton sometimes delivered no callback after a cleared draft on iPad.
// No direct UIPasteboard access: UIKit supplies providers only on user action.
@MainActor
final class CaptionPasteTarget: NSObject, UIPasteConfigurationSupporting {
    var pasteConfiguration: UIPasteConfiguration? = UIPasteConfiguration(forAccepting: NSString.self)
    var receive: ([String]) -> Void = { _ in }
    var begin: () -> Void = {}
    var acceptsNewPaste = true
    private var pendingID: UUID?
    // Remote providers may outlive the paste action. Retain both the provider
    // and its load until completion or actual draft disposal, not a UI update.
    private var pendingProvider: NSItemProvider?
    private var pendingProgress: Progress?
    var hasPendingPaste: Bool { pendingID != nil }

    func canPaste(_ itemProviders: [NSItemProvider]) -> Bool {
        itemProviders.count == 1 && itemProviders[0].canLoadObject(ofClass: NSString.self)
    }

    func paste(itemProviders: [NSItemProvider]) {
        guard acceptsNewPaste, !hasPendingPaste else { return }
        // Snapshot the draft-specific callback before the asynchronous load.
        let completion = receive
        nativeFixtureDiagnostic("youtube paste providers received")
        guard canPaste(itemProviders) else { completion([]); return }
        let id = UUID()
        let provider = itemProviders[0]
        pendingID = id
        pendingProvider = provider
        begin()
        pendingProgress = provider.loadObject(ofClass: NSString.self) { [weak self] object, _ in
            let values = (object as? String).map { [$0] } ?? []
            DispatchQueue.main.async {
                guard let self, self.pendingID == id else { return }
                self.pendingID = nil
                self.pendingProvider = nil
                self.pendingProgress = nil
                completion(values)
            }
        }
    }

    func cancelPendingPaste() {
        // Invalidate before cancelling; a late callback cannot deliver into a
        // newer draft even when the underlying provider ignores cancellation.
        pendingID = nil
        let progress = pendingProgress
        pendingProgress = nil
        pendingProvider = nil
        progress?.cancel()
    }
}

private struct CaptionSystemPasteControl: UIViewRepresentable {
    let enabled: Bool
    let accessibilityID: String
    let pasteLabel: String
    let begin: () -> Void
    let receive: ([String]) -> Void

    func makeCoordinator() -> CaptionPasteTarget { CaptionPasteTarget() }

    func makeUIView(context: Context) -> UIPasteControl {
        let configuration = UIPasteControl.Configuration()
        configuration.displayMode = .iconAndLabel
        let control = UIPasteControl(configuration: configuration)
        control.target = context.coordinator
        control.accessibilityLabel = pasteLabel
        control.accessibilityIdentifier = accessibilityID
        context.coordinator.receive = receive
        context.coordinator.begin = begin
        return control
    }

    func updateUIView(_ control: UIPasteControl, context: Context) {
        context.coordinator.receive = receive
        context.coordinator.begin = begin
        context.coordinator.acceptsNewPaste = enabled
        // Keep the system paste target attached while its provider is loading.
        // Removing it on every pending-state render can disrupt a remote
        // provider handoff. Keep UIKit interaction alive during the load;
        // the target rejects duplicate paste requests until completion.
        control.isUserInteractionEnabled = enabled || context.coordinator.hasPendingPaste
    }

    static func dismantleUIView(_ control: UIPasteControl, coordinator: CaptionPasteTarget) {
        coordinator.acceptsNewPaste = false
        coordinator.cancelPendingPaste()
        control.target = nil
    }
}

private struct CaptionImportRequest: Identifiable {
    let id = UUID()
    let videoID: String
    let target: Bool
}

// Standard system text editing/paste only; do not read the clipboard
// automatically, fetch publisher caption files or upload learner text.
struct CaptionPasteSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var error: String?
    @State private var clipboardAccepted = false
    @State private var clipboardPending = false
    @State private var clipboardRevision = UUID()
    @FocusState private var editing: Bool
    let target: Bool
    let accessibilityPrefix: String
    let commit: (String) throws -> Void

    init(target: Bool, accessibilityPrefix: String = "youtube-caption-paste",
         commit: @escaping (String) throws -> Void) {
        self.target = target
        self.accessibilityPrefix = accessibilityPrefix
        self.commit = commit
    }

    private var editorText: Binding<String> {
        Binding(get: { text }, set: { value in
            if text.isEmpty != value.isEmpty { clipboardRevision = UUID() }
            if value != text { clipboardPending = false }
            text = value
        })
    }

    var body: some View {
        let requestRevision = clipboardRevision
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                Text("Dán nội dung SRT/VTT có mốc thời gian mà bạn được phép sử dụng.")
                    .font(.callout)
                // Use a system-mediated, user-initiated paste instead of
                // reading the clipboard automatically. Never replace an
                // existing learner draft without their explicit clear/edit.
                CaptionSystemPasteControl(enabled: text.isEmpty && !clipboardPending, accessibilityID: accessibilityPrefix + "-clipboard", pasteLabel: "Dán phụ đề từ bộ nhớ tạm", begin: {
                    guard CaptionClipboardDraft.canAccept(request: requestRevision, current: clipboardRevision, text: text) else { return }
                    error = nil
                    clipboardPending = true
                }) { values in
                    nativeFixtureDiagnostic("youtube paste callback received")
                    guard CaptionClipboardDraft.canAccept(request: requestRevision, current: clipboardRevision, text: text) else {
                        nativeFixtureDiagnostic("youtube paste callback stale")
                        return
                    }
                    clipboardPending = false
                    do {
                        text = try CaptionClipboardDraft.validatedText(values)
                        clipboardRevision = UUID()
                        error = nil
                        clipboardAccepted = true
                        editing = false
                        nativeFixtureDiagnostic("youtube paste accepted")
                    } catch {
                        clipboardAccepted = false
                        self.error = error.localizedDescription
                        nativeFixtureDiagnostic("youtube paste rejected")
                    }
                }
                .frame(width: 120, height: 44)
                .disabled(!text.isEmpty)
                // Recreate the native paste control when a rejected draft
                // is cleared, rather than retaining its disabled state.
                .id(clipboardRevision)
                if clipboardPending {
                    HStack {
                        ProgressView("Đang nhận phụ đề…")
                            .accessibilityIdentifier(accessibilityPrefix + "-pending")
                        Spacer()
                        Button("Dừng dán") {
                            clipboardRevision = UUID()
                            clipboardPending = false
                            error = nil
                            editing = true
                        }
                        .frame(minHeight: 44)
                        .accessibilityIdentifier(accessibilityPrefix + "-cancel-pending")
                    }
                }
                if text.isEmpty {
                    Text("Nếu nút dán không phản hồi, nhấn giữ ô nhập rồi chọn Dán.")
                        .font(.footnote)
                        .accessibilityIdentifier(accessibilityPrefix + "-help")
                }
                TextEditor(text: editorText)
                    .focused($editing)
                    .font(.body)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(Color.secondary.opacity(0.5)))
                    .accessibilityLabel("Nội dung phụ đề có mốc thời gian")
                    .accessibilityIdentifier(accessibilityPrefix + "-text")
                    .onChange(of: text) { _, value in
                        error = nil
                        if value.isEmpty { clipboardAccepted = false }
                    }
                if clipboardAccepted && !text.isEmpty {
                    Text("Đã dán nội dung. Bạn có thể chỉnh sửa trước khi lưu.")
                        .font(.footnote)
                        .accessibilityIdentifier(accessibilityPrefix + "-accepted")
                }
                if let error {
                    Text(error).foregroundStyle(.primary).font(.callout)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityIdentifier(accessibilityPrefix + "-error")
                }
                if !text.isEmpty {
                    // Clear any uncommitted draft, including a successful
                    // paste. Attached caption tracks remain untouched.
                    Button("Xóa nội dung nhập") {
                        editing = false
                        clipboardRevision = UUID()
                        text = ""
                        self.error = nil
                        clipboardAccepted = false
                    }
                    .buttonStyle(.bordered).frame(minHeight: 44)
                    .accessibilityIdentifier(accessibilityPrefix + "-clear")
                }
            }
            .task(id: clipboardPending) {
                guard clipboardPending else { return }
                do { try await Task.sleep(for: .seconds(30)) } catch { return }
                guard !Task.isCancelled, clipboardPending else { return }
                clipboardRevision = UUID()
                clipboardPending = false
                error = "Chưa nhận được phụ đề. Hãy thử dán lại hoặc nhấn giữ ô nhập để dán."
            }
            .padding()
            .navigationTitle(target ? "Dán phụ đề Việt" : "Dán phụ đề Anh")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Hủy") { dismiss() } }
                // Keep Save reachable above the editor and software keyboard.
                // One explicit tap dismisses focus, validates, and saves or
                // leaves the draft visible with its localized error.
                ToolbarItem(placement: .confirmationAction) {
                    Button("Lưu") {
                        editing = false
                        do { try commit(text); dismiss() }
                        catch { self.error = error.localizedDescription }
                    }
                    .disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    .accessibilityLabel("Lưu phụ đề")
                    .accessibilityIdentifier(accessibilityPrefix + "-save")
                }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Xong") { editing = false }
                        .accessibilityIdentifier(accessibilityPrefix + "-keyboard-done")
                }
            }
        }
    }
}

@MainActor
struct YouTubeStudyView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @StateObject private var player = YouTubePlayerController()
    @State private var shelf = YouTubeShelf()
    @State private var activeID: String?
    @State private var input = ""
    @State private var linkPasteRevision = UUID()
    @State private var linkPastePending = false
    @FocusState private var linkFocused: Bool
    @State private var error: String?
    @State private var linkError: String?
    @State private var storageFailed = false
    @State private var picking = false
    @State private var fileRequest: CaptionImportRequest?
    @State private var pasteRequest: CaptionImportRequest?
    @State private var selection: Cue?
    @State private var loop: Cue?
    @State private var savedOnly = false
    @State private var mode = YouTubeStudyMode.playback
    @State private var playerAttempt = 0
    private var record: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("LinguaFlow/YouTube", isDirectory: true).appendingPathComponent("shelf.json")
    }
    private var lesson: YouTubeLesson? { activeID.flatMap { shelf.lessons[$0] } }
    private var currentSample: YouTubePlayerController.Sample? {
        guard mode.usesPlayer, player.ready, let sample = player.sample, sample.videoID == activeID else { return nil }
        return sample
    }
    private func invalidateLinkPaste() {
        linkPasteRevision = UUID()
        linkPastePending = false
    }

    private func setLinkDraft(_ value: String) {
        guard value != input else { return }
        invalidateLinkPaste()
        input = value
        linkError = nil
    }

    private var linkDraft: Binding<String> {
        Binding(get: { input }, set: { setLinkDraft($0) })
    }

    var body: some View {
        let requestRevision = linkPasteRevision
        NavigationStack {
            GeometryReader { geometry in
                if let lesson {
                    let layout = YouTubeStudyLayout(width: Double(geometry.size.width), height: Double(geometry.size.height))
                    if !mode.usesPlayer {
                        // Local caption preparation and saved review do not
                        // construct a WKWebView or need a remote player clock.
                        VStack(alignment: .leading, spacing: 8) {
                            if mode == .savedReview {
                                Text("Ôn tập ngoại tuyến").font(.headline)
                                    .accessibilityIdentifier("youtube-offline-review-title")
                                Text("Đọc câu và từ đã lưu mà không kết nối YouTube.").font(.footnote)
                            } else if mode == .readCaptions {
                                Text("Đọc phụ đề ngoại tuyến").font(.headline)
                                    .accessibilityIdentifier("youtube-offline-read-title")
                                Text("Đọc toàn bộ phụ đề Anh–Việt có trên máy. Mở video lại để nghe, tua hoặc lặp câu.").font(.footnote)
                            } else {
                                Text("Chuẩn bị phụ đề").font(.headline)
                                    .accessibilityIdentifier("youtube-prepare-title")
                                Text("Thêm phụ đề được phép trước khi kết nối YouTube. Mốc phát sẽ được kiểm tra khi mở video.").font(.footnote)
                            }
                            Button(mode == .savedReview ? "Tiếp tục phát video" : "Mở video") { mode = .playback }
                                .buttonStyle(.bordered).frame(minHeight: 44)
                                .accessibilityIdentifier("youtube-resume-player")
                            captions(lesson).layoutPriority(1)
                        }
                    } else if layout.sideBySide {
                        HStack(alignment: .top, spacing: 12) {
                            ScrollView {
                                playerPanel(lesson, layout: layout)
                            }.frame(width: CGFloat(layout.playerWidth))
                            captions(lesson)
                        }
                    } else {
                        VStack(spacing: 8) {
                            playerPanel(lesson, layout: layout)
                            captions(lesson).layoutPriority(1)
                        }
                    }
                } else {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            Text("Học với YouTube").font(.largeTitle.bold())
                            Text("Video phát qua player chính thức của YouTube; Google có thể xử lý dữ liệu khi bạn mở video. LinguaFlow không tải âm thanh hoặc lấy phụ đề tự động. Chỉ thêm phụ đề bạn có quyền sử dụng.")
                            if let privacy = URL(string: "https://policies.google.com/privacy") { Link("Chính sách quyền riêng tư của Google", destination: privacy) }
                            HStack {
                                TextField("Dán liên kết video", text: linkDraft).textFieldStyle(.roundedBorder)
                                    .textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL)
                                    .focused($linkFocused).submitLabel(.go)
                                    .onSubmit { openInput() }
                                    .accessibilityIdentifier("youtube-link-input")
                                if !input.isEmpty {
                                    Button { setLinkDraft(""); linkFocused = true } label: {
                                        Image(systemName: "xmark.circle.fill").frame(width: 44, height: 44)
                                    }.accessibilityLabel("Xóa liên kết").accessibilityIdentifier("youtube-clear-link")
                                }
                            }
                            // An explicit system action is easier than a
                            // long-press or typing on a small screen. Do not
                            // inspect clipboard contents or overwrite a draft.
                            CaptionSystemPasteControl(enabled: input.isEmpty && !linkPastePending,
                                accessibilityID: "youtube-link-paste-clipboard",
                                pasteLabel: "Dán liên kết từ bộ nhớ tạm", begin: {
                                    guard activeID == nil, requestRevision == linkPasteRevision, input.isEmpty else { return }
                                    linkError = nil
                                    linkPastePending = true
                                }) { values in
                                    guard activeID == nil, requestRevision == linkPasteRevision, input.isEmpty else { return }
                                    invalidateLinkPaste()
                                    do {
                                        input = try YouTubeLink.pastedText(values)
                                        linkError = nil
                                        linkFocused = false
                                    } catch {
                                        linkError = error.localizedDescription
                                    }
                                }
                                .frame(width: 120, height: 44)
                                .disabled(!input.isEmpty)
                                .id(linkPasteRevision)
                            if linkPastePending {
                                HStack {
                                    ProgressView("Đang nhận liên kết…")
                                        .accessibilityIdentifier("youtube-link-paste-pending")
                                    Spacer()
                                    Button("Dừng dán") {
                                        invalidateLinkPaste()
                                        linkError = nil
                                        linkFocused = true
                                    }
                                    .frame(minHeight: 44)
                                    .accessibilityIdentifier("youtube-link-paste-cancel-pending")
                                }
                            }
                            if let linkError {
                                Text(linkError)
                                    .font(.callout).foregroundStyle(.primary)
                                    .fixedSize(horizontal: false, vertical: true)
                                    .accessibilityIdentifier("youtube-link-error")
                            }
                            Button("Mở video") { openInput() }
                                .buttonStyle(.borderedProminent).disabled(storageFailed).frame(minHeight: 44)
                                .accessibilityIdentifier("youtube-open-link")
                            Button("Chuẩn bị phụ đề trước") { openInput(mode: .prepareCaptions) }
                                .buttonStyle(.bordered).disabled(storageFailed).frame(minHeight: 44)
                                .accessibilityIdentifier("youtube-prepare-link")
                            ForEach(shelf.lessons.keys.sorted(), id: \.self) { id in
                                VStack(alignment: .leading, spacing: 4) {
                                    Button("Tiếp tục video " + id) { do { try open(id) } catch { self.error = error.localizedDescription } }
                                        .disabled(storageFailed).frame(minHeight: 44)
                                        .accessibilityIdentifier("youtube-reopen-" + id)
                                    if let item = shelf.lessons[id], item.english.isEmpty || item.vietnamese.isEmpty {
                                        Button("Chuẩn bị phụ đề") {
                                            do { try open(id, mode: .prepareCaptions) }
                                            catch { self.error = error.localizedDescription }
                                        }.disabled(storageFailed).frame(minHeight: 44)
                                            .accessibilityIdentifier("youtube-prepare-" + id)
                                    }
                                    if shelf.lessons[id]?.offlineStudyMode == .readCaptions {
                                        Button("Đọc toàn bộ phụ đề ngoại tuyến") {
                                            do { try open(id, mode: .readCaptions) }
                                            catch { self.error = error.localizedDescription }
                                        }.disabled(storageFailed).frame(minHeight: 44)
                                            .accessibilityIdentifier("youtube-offline-read-" + id)
                                    }
                                    if shelf.lessons[id]?.hasSavedReview == true {
                                        Button("Ôn câu và từ đã lưu") {
                                            do { try open(id, mode: .savedReview) }
                                            catch { self.error = error.localizedDescription }
                                        }.disabled(storageFailed).frame(minHeight: 44)
                                            .accessibilityIdentifier("youtube-offline-review-" + id)
                                    }
                                }
                            }
                        }.padding()
                    }
                }
            }.padding(.horizontal, 12)
            .navigationTitle("YouTube • LinguaFlow").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Đóng") { fileRequest = nil; flushPosition(); player.closePlayer(); dismiss() }
                }
                if activeID != nil {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Link khác") { fileRequest = nil; flushPosition(); player.closePlayer(); activeID = nil; selection = nil; loop = nil; savedOnly = false; mode = .playback }
                    }
                }
            }
            .fileImporter(isPresented: $picking, allowedContentTypes: [.item]) { result in
                guard let request = fileRequest else { return }
                fileRequest = nil
                // The document picker returns asynchronously. Never attach a
                // file to whichever video happens to be active on its return.
                guard activeID == request.videoID else { return }
                do {
                    let url = try result.get()
                    let access = url.startAccessingSecurityScopedResource()
                    defer { if access { url.stopAccessingSecurityScopedResource() } }
                    var next = shelf
                    try next.attachCaptionFile(videoID: request.videoID, url: url,
                                               target: request.target, duration: currentSample?.duration)
                    try persist(next)
                } catch { self.error = error.localizedDescription }
            }
            .sheet(item: $pasteRequest) { request in
                CaptionPasteSheet(target: request.target) { text in
                    guard activeID == request.videoID else { throw ImportError.staleTranslation }
                    var next = shelf
                    try next.attachPastedCaption(videoID: request.videoID, text: text,
                                                 target: request.target, duration: currentSample?.duration)
                    try persist(next)
                }
            }
            .alert("LinguaFlow", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
                Button("OK") { error = nil }
            } message: { Text(error ?? "") }
            .task(id: linkPastePending) {
                guard linkPastePending else { return }
                do { try await Task.sleep(for: .seconds(30)) } catch { return }
                guard !Task.isCancelled, linkPastePending, activeID == nil else { return }
                invalidateLinkPaste()
                linkError = "Chưa nhận được liên kết. Hãy thử dán lại hoặc nhấn giữ ô nhập rồi chọn Dán."
            }
            .onAppear { recover() }
            .onDisappear { player.pause() }
            .onChange(of: phase) { _, value in if value != .active { loop = nil; flushPosition(); player.pause() } }
            .onChange(of: player.commandFailure) { _, value in
                if value != nil { loop = nil }
            }
            .onChange(of: player.sample) { _, value in
                // Do not restart a previous loop after a lost clock/video.
                if value == nil { loop = nil; return }
                guard mode.usesPlayer, let value, var next = lesson, value.videoID == next.videoID, [0, 1, 2].contains(value.state) else { return }
                if let pendingLoop = loop {
                    if player.commandFailure != nil || phase != .active ||
                        !YouTubeLesson.canPlay(pendingLoop, duration: value.duration) {
                        loop = nil
                    } else if (value.state == 1 && value.time >= pendingLoop.end) ||
                                (value.state == 0 && value.time >= pendingLoop.start) {
                        player.repeatFrom(pendingLoop.start, cueEnd: pendingLoop.end)
                        return
                    }
                }
                if abs(next.position - value.time) >= 1 {
                    next.position = value.time
                    do { try save(next) } catch { if self.error == nil { self.error = error.localizedDescription }; player.pause() }
                }
            }
        }
    }

    // Leave the player without abandoning the same lesson or losing its
    // last sampled position. Full bilingual lessons remain readable even
    // if YouTube is blocked or the learner wants to review without playback.
    private func prepareCurrentCaptions() {
        guard mode.usesPlayer, let lesson else { return }
        let destination = lesson.offlineStudyMode
        flushPosition()
        player.closePlayer()
        loop = nil
        selection = nil
        savedOnly = false
        mode = destination
    }

    func flushPosition() {
        guard mode.usesPlayer, var next = lesson, let value = player.sample, value.videoID == next.videoID,
              [0, 1, 2].contains(value.state) else { return }
        next.position = value.time
        do { try save(next) } catch { self.error = error.localizedDescription }
    }

    func recover() {
        do {
            if FileManager.default.fileExists(atPath: record.path) {
                shelf = try JSONDecoder().decode(YouTubeShelf.self, from: Data(contentsOf: record))
            }
        } catch { storageFailed = true; self.error = "Không đọc được thư viện YouTube. Không ghi đè dữ liệu cũ." }
    }
    func persist(_ next: YouTubeShelf) throws {
        guard !storageFailed else { throw YouTubeImportError.storageUnavailable }
        try FileManager.default.createDirectory(at: record.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(next).write(to: record, options: .atomic)
        shelf = next
    }
    func openInput(mode: YouTubeStudyMode = .playback) {
        // A rejected link is an editable input error, not a modal interruption.
        // Keep the entered text and its current keyboard focus for correction.
        let id: String
        do { id = try YouTubeLink.sharedVideoID(input) }
        catch { linkError = error.localizedDescription; return }
        linkError = nil
        // Only a valid lesson needs the full player viewport. Other errors
        // (storage and import) retain the existing alert and recovery behavior.
        do { try open(id, mode: mode) } catch { self.error = error.localizedDescription }
    }
    func open(_ id: String, mode: YouTubeStudyMode = .playback) throws {
        guard !storageFailed else { throw YouTubeImportError.storageUnavailable }
        var next = shelf
        try next.open(id)
        try persist(next)
        invalidateLinkPaste()
        linkFocused = false
        linkError = nil
        fileRequest = nil
        player.closePlayer()
        self.mode = mode
        activeID = id
        selection = nil
        loop = nil
        savedOnly = mode.startsSavedOnly
    }
    func save(_ next: YouTubeLesson) throws {
        var updated = shelf
        updated.lessons[next.videoID] = next
        try persist(updated)
    }

    // Keep text lookup/save available when a real player clock is unavailable.
    // Seek/hold/repeat depend on the current video's validated duration.
    private func canPlay(_ cue: Cue) -> Bool {
        player.ready && YouTubeLesson.canPlay(cue, duration: currentSample?.duration)
    }

    private func activeCue(_ lesson: YouTubeLesson) -> Cue? {
        guard let value = currentSample else { return nil }
        return lesson.playableCue(at: value.time, duration: value.duration)
    }

    func playerPanel(_ lesson: YouTubeLesson, layout: YouTubeStudyLayout) -> some View {
        VStack(spacing: 6) {
            if layout.canEmbed {
                OfficialYouTubePlayer(controller: player, id: lesson.videoID, position: lesson.position,
                                      accessibilitySuppressed: pasteRequest != nil || picking)
                    .frame(width: CGFloat(layout.playerWidth), height: CGFloat(layout.playerHeight)).id("\(lesson.videoID):\(playerAttempt)")
                    // Keep the iframe and its position intact but prevent focus
                    // escaping to background web controls while a modal editor
                    // or document picker owns accessibility navigation.
                    .accessibilityHidden(pasteRequest != nil || picking)
            } else { Text("Mở rộng cửa sổ để phát video.") }
            if let message = player.message {
                Text(message).font(.footnote)
                if player.canRetry && layout.canEmbed {
                    Button("Thử lại video") {
                        if player.prepareRetry() {
                            loop = nil
                            playerAttempt += 1
                        }
                    }.buttonStyle(.bordered).frame(minHeight: 44)
                        .accessibilityIdentifier("youtube-retry-player")
                }
                if let url = lesson.watchURL { Link("Mở trên YouTube", destination: url) }
            } else if !player.ready { ProgressView("Đang mở YouTube…") }
            if player.commandFailure != nil {
                Text("Không điều khiển được video. Chạm lại thao tác khi player sẵn sàng; lặp câu đã tắt.")
                    .font(.footnote).foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("youtube-command-failed")
            }
            if let cue = activeCue(lesson) {
                ScrollView {
                    VStack(spacing: 4) {
                        Text(cue.text).font(.headline)
                        if let vi = lesson.translationText(for: cue) { Text(vi).foregroundStyle(.primary) }
                        else { Text("Chưa có bản dịch cho câu này.").foregroundStyle(.secondary) }
                    }.frame(maxWidth: .infinity)
                }.frame(height: 88)
            } else if player.ready && currentSample == nil && !lesson.english.isEmpty {
                Text("Đang chờ mốc phát từ YouTube…").font(.footnote)
                    .foregroundStyle(.secondary)
                    .accessibilityIdentifier("youtube-caption-clock-waiting")
            }
            HStack {
                Menu {
                    ForEach(player.rateInfo?.rates ?? [], id: \.self) { rate in
                        Button { player.speed(rate) } label: {
                            if player.rateInfo?.current == rate {
                                Label("\(rate, specifier: "%.3g")×", systemImage: "checkmark")
                            } else {
                                Text("\(rate, specifier: "%.3g")×")
                            }
                        }
                    }
                } label: {
                    if let current = player.rateInfo?.current {
                        Text("Tốc độ \(current, specifier: "%.3g")×")
                    } else {
                        Text("Tốc độ")
                    }
                }
                .disabled(currentSample == nil || (player.rateInfo?.rates.isEmpty ?? true))
                .accessibilityIdentifier("youtube-playback-rate")
                .accessibilityHint("Chỉ chọn tốc độ mà player YouTube hỗ trợ.")
                if loop != nil { Button("Tắt lặp") { loop = nil }.frame(minHeight: 44) }
            }.frame(minHeight: 44).disabled(!player.ready)
        }
    }

    func captions(_ lesson: YouTubeLesson) -> some View {
        VStack(spacing: 6) {
            if !lesson.english.isEmpty {
                Button {
                    savedOnly.toggle()
                    nativeFixtureDiagnostic("youtube saved review enabled=\(savedOnly)")
                } label: {
                    HStack(spacing: 8) {
                        Text("Ôn câu và từ đã lưu").font(.body)
                        Spacer(minLength: 8)
                        Image(systemName: savedOnly ? "checkmark.circle.fill" : "circle")
                            .accessibilityHidden(true)
                        Text(savedOnly ? "Bật" : "Tắt").font(.subheadline)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.bordered)
                .accessibilityLabel("Ôn câu và từ đã lưu")
                .accessibilityValue(savedOnly ? "Bật" : "Tắt")
                .accessibilityHint("Chạm để đổi giữa bài học đầy đủ và nội dung đã lưu.")
                .accessibilityIdentifier("youtube-saved-only")
            }
            captionScroll(lesson)
        }
    }

    private func captionScroll(_ lesson: YouTubeLesson) -> some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 10) {
                    if lesson.english.isEmpty {
                        Text("Chưa có phụ đề tiếng Anh. Thêm tệp phụ đề có quyền sử dụng để bắt đầu học.")
                            .font(.footnote).foregroundStyle(.secondary)
                        Button("Thêm phụ đề Anh (SRT/VTT)") { player.pause(); fileRequest = CaptionImportRequest(videoID: lesson.videoID, target: false); picking = true }
                            .buttonStyle(.bordered).frame(minHeight: 44)
                            .accessibilityIdentifier("youtube-add-english")
                        Button("Dán nội dung phụ đề Anh") {
                            player.pause()
                            pasteRequest = CaptionImportRequest(videoID: lesson.videoID, target: false)
                        }.buttonStyle(.bordered).frame(minHeight: 44)
                            .accessibilityIdentifier("youtube-paste-english")
                    } else if lesson.vietnamese.isEmpty {
                        // Always place the authorized manual path before the optional
                        // device model panel, whose size/status can change during setup.
                        Button("Thêm phụ đề Việt cùng mốc") { player.pause(); fileRequest = CaptionImportRequest(videoID: lesson.videoID, target: true); picking = true }
                            .buttonStyle(.bordered).frame(minHeight: 44)
                        Button("Dán nội dung phụ đề Việt") {
                            player.pause()
                            pasteRequest = CaptionImportRequest(videoID: lesson.videoID, target: true)
                        }.buttonStyle(.bordered).frame(minHeight: 44)
                            .accessibilityIdentifier("youtube-paste-vietnamese")
                        if #available(iOS 18.0, *) {
                            DeviceTranslationPanel(source: lesson.english) { responses in
                                guard activeID == lesson.videoID else { throw ImportError.staleTranslation }
                                var next = shelf
                                try next.applyDeviceTranslation(videoID: lesson.videoID, source: lesson.english, responses: responses)
                                try persist(next)
                            }.id(lesson.videoID)
                        } else {
                            Text("Chưa có bản dịch Việt.").font(.footnote)
                        }
                    } else if lesson.translationSource == "apple-device" {
                        Text("Dịch tự động trên thiết bị — hãy đối chiếu với câu gốc.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    if mode.usesPlayer {
                        let complete = lesson.offlineStudyMode == .readCaptions
                        Button(complete ? "Đọc phụ đề không mở video" : "Chuẩn bị phụ đề không tải video") {
                            prepareCurrentCaptions()
                        }
                        .buttonStyle(.bordered).frame(minHeight: 44)
                        .accessibilityIdentifier(complete ? "youtube-read-current" : "youtube-prepare-current")
                    }
                    if !lesson.english.isEmpty {
                        if let duration = currentSample?.duration,
                           lesson.english.contains(where: { !YouTubeLesson.canPlay($0, duration: duration) }) {
                            Text("Một số mốc phụ đề không vừa với thời lượng video. Bạn vẫn có thể đọc và lưu câu, nhưng không thể tua hoặc lặp câu sai mốc.")
                                .font(.footnote).foregroundStyle(.primary)
                                .accessibilityIdentifier("youtube-caption-duration-warning")
                        }
                        if savedOnly {
                            if !lesson.hasSavedReview {
                                Text("Chưa có câu hoặc từ đã lưu.").font(.footnote).foregroundStyle(.secondary)
                            }
                            Text("Từ đã lưu").font(.headline)
                            if (lesson.wordNotes ?? []).isEmpty { Text("Chưa có từ đã lưu.") }
                            ForEach(lesson.wordNotes ?? []) { note in
                                if let cue = lesson.english.first(where: { $0.id == note.cueID }) {
                                    SavedWordRow(note: note, cue: cue, translation: lesson.translationText(for: cue), replayAvailable: canPlay(cue)) {
                                        savedOnly = false
                                        selection = cue
                                        loop = nil
                                        if canPlay(cue) { player.seek(cue.start, cueEnd: cue.end) }
                                    }
                                }
                            }
                        }
                        if selection != nil { Button("Theo dõi phụ đề") { selection = nil } }
                    }
                    ForEach(lesson.english.filter { !savedOnly || lesson.saved.contains($0.id) }) { cue in
                        VStack(alignment: .leading, spacing: 5) {
                            HStack(alignment: .top, spacing: 8) {
                            Button {
                                selection = selection?.id == cue.id ? nil : cue
                                loop = nil
                                if canPlay(cue) { player.seek(cue.start, cueEnd: cue.end) }
                            } label: {
                                VStack(alignment: .leading) {
                                    Text(String(format: "%d:%02d", Int(cue.start)/60, Int(cue.start)%60)).font(.caption)
                                    Text(cue.text).font(.body.bold())
                                    if let vi = lesson.translationText(for: cue) { Text(vi) }
                                }.frame(maxWidth: .infinity, alignment: .leading)
                            }.buttonStyle(.plain)
                                .accessibilityIdentifier("youtube-cue-" + cue.id)
                            // Saving does not require seeking, opening a detail panel,
                            // or waiting for the remote player. Keep a full touch target.
                            Button {
                                guard activeID == lesson.videoID else { return }
                                var next = shelf
                                do {
                                    try next.toggleSavedCue(videoID: lesson.videoID, cue: cue)
                                    try persist(next)
                                } catch { self.error = error.localizedDescription }
                            } label: {
                                Image(systemName: lesson.saved.contains(cue.id) ? "bookmark.fill" : "bookmark")
                                    .frame(width: 44, height: 44)
                            }.buttonStyle(.bordered)
                                .accessibilityLabel(lesson.saved.contains(cue.id) ? "Bỏ lưu" : "Lưu câu")
                                .accessibilityIdentifier("youtube-save-" + cue.id)
                            }
                            if selection?.id == cue.id {
                                Text(lesson.translationLabel(for: cue)).font(.caption).foregroundStyle(.secondary)
                                Button("Dừng tại câu này") {
                                    guard canPlay(cue), let duration = currentSample?.duration else { return }
                                    loop = nil
                                    let offset = min(0.02, min((cue.end - cue.start) / 2, (duration - cue.start) / 2))
                                    player.hold(cue.start + offset, cueEnd: cue.end)
                                }.buttonStyle(.borderedProminent).frame(minHeight: 44).disabled(!canPlay(cue))
                                    .accessibilityIdentifier("youtube-study-" + cue.id)
                                    .accessibilityHint("Tạm dừng tại câu; player YouTube có thể tìm tới keyframe gần nhất.")
                                CueTranslationEditor(current: lesson.translationText(for: cue)) { expected, text in
                                    guard activeID == lesson.videoID else { throw ImportError.staleTranslation }
                                    var next = shelf
                                    try next.editTranslation(videoID: lesson.videoID, cue: cue, expected: expected, text: text)
                                    try persist(next)
                                }.id(lesson.videoID + ":" + cue.id)
                                Button("Lặp câu") {
                                    guard canPlay(cue) else { return }
                                    loop = cue; player.repeatFrom(cue.start, cueEnd: cue.end)
                                }.disabled(!canPlay(cue)).buttonStyle(.bordered).frame(minHeight: 44)
                                CueWordPanel(cue: cue, notes: lesson.wordNotes ?? [], translation: lesson.translationText(for: cue)) { term, expected, meaning in
                                    guard activeID == lesson.videoID else { throw ImportError.staleTranslation }
                                    var next = shelf
                                    try next.setWordNote(videoID: lesson.videoID, cue: cue, term: term, expected: expected, meaning: meaning)
                                    try persist(next)
                                }.id(lesson.videoID + ":" + cue.id)
                            }
                        }.padding(10)
                            .background(activeCue(lesson)?.id == cue.id ? Color.accentColor.opacity(0.15) : Color.secondary.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
                            .id(cue.id)
                    }
                }
            }.accessibilityIdentifier("youtube-transcript")
                .onChange(of: activeCue(lesson)?.id) { _, id in
                if let id, !savedOnly, selection == nil { proxy.scrollTo(id, anchor: .center) }
            }
        }
    }
}