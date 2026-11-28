import UIKit
import Capacitor
import AppIntents
import WidgetKit
import Speech
import AVFoundation

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    // 휴대폰 알림(APNs) 토큰을 화면 쪽 PushNotifications 에 넘김(2026-11-24) — 이 두 줄이 없으면 알림 토큰을 받지 못합니다
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// MARK: - Siri · Spotlight · 단축어 앱(2026-11-23 앱 심사 대비 — 앱에서만 되는 기능)
// 「가록에 지출 기록」처럼 말하거나 Spotlight 에서 찾으면 그 화면을 엽니다. 저장은 화면에서 이용자가 누릅니다.

@available(iOS 16.0, *)
struct GalogExpenseIntent: AppIntent {
    static let title: LocalizedStringResource = "지출 기록"
    static let description = IntentDescription("가록에서 지출 기록 창을 엽니다.")
    static let openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult {
        GalogLink.request("expense")
        return .result()
    }
}

@available(iOS 16.0, *)
struct GalogOneLineIntent: AppIntent {
    static let title: LocalizedStringResource = "한 줄 기록"
    static let description = IntentDescription("가록의 한 줄 기록 칸을 엽니다.")
    static let openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult {
        GalogLink.request("oneline")
        return .result()
    }
}

@available(iOS 16.0, *)
struct GalogVoiceIntent: AppIntent {
    static let title: LocalizedStringResource = "말로 기록"
    static let description = IntentDescription("가록을 열고 바로 말을 듣습니다. 들은 말은 한 줄 기록으로 읽고, 저장 전에 확인합니다.")
    static let openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult {
        GalogLink.request("voice")
        return .result()
    }
}

@available(iOS 16.0, *)
struct GalogWalkIntent: AppIntent {
    static let title: LocalizedStringResource = "산책 기록"
    static let description = IntentDescription("가록 다이어리의 산책 화면을 엽니다.")
    static let openAppWhenRun: Bool = true
    @MainActor func perform() async throws -> some IntentResult {
        GalogLink.request("walk")
        return .result()
    }
}

@available(iOS 16.0, *)
struct GalogShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: GalogExpenseIntent(), phrases: ["\(.applicationName)에 지출 기록", "\(.applicationName) 지출 기록"])
        AppShortcut(intent: GalogOneLineIntent(), phrases: ["\(.applicationName) 한 줄 기록", "\(.applicationName)에 한 줄 기록"])
        AppShortcut(intent: GalogVoiceIntent(), phrases: ["\(.applicationName) 말로 기록", "\(.applicationName)에 말로 기록"])
        AppShortcut(intent: GalogWalkIntent(), phrases: ["\(.applicationName) 산책 기록", "\(.applicationName)에서 산책 시작"])
    }
}

// MARK: - 홈 화면 위젯에 넘길 요약(2026-11-25 — datasmith-widget.js 가 부름)
// 화면이 만든 숫자 · 날짜 요약(JSON)을 앱과 위젯만 함께 쓰는 이 휴대폰 안 공간(App Group)에 두고 위젯을 새로 그림. 서버로 보내지 않음.

@objc(GalogWidgetPlugin)
public class GalogWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GalogWidgetPlugin"
    public let jsName = "GalogWidget"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)]

    @objc func save(_ call: CAPPluginCall) {
        guard let svc = call.getString("svc"), ["ledger", "pet", "baby", "senior", "care", "todo"].contains(svc),
              let json = call.getString("json"), json.count < 20000 else { call.reject("bad"); return }
        guard let ud = UserDefaults(suiteName: "group.kr.galog.app") else { call.reject("no group"); return }
        ud.set(json, forKey: "snap." + svc)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

// MARK: - 말로 기록(2026-11-27 — datasmith-voice.js 가 부름)
// 마이크 단추를 누른 동안만 휴대폰의 음성 인식(SFSpeechRecognizer)으로 말을 글자로 바꿔 화면에 넘김. 되면 기기 안에서만 처리.
// 가록은 말소리를 받거나 저장하지 않음(처리방침 「말로 적기」). 글자는 화면이 한 줄 기록처럼 읽고, 저장은 이용자가 확인한 뒤에만.

@objc(GalogSpeechPlugin)
public class GalogSpeechPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GalogSpeechPlugin"
    public let jsName = "GalogSpeech"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var last = ""

    @objc func available(_ call: CAPPluginCall) {
        let r = SFSpeechRecognizer(locale: Locale(identifier: "ko-KR"))
        call.resolve(["available": r?.isAvailable ?? false])
    }

    @objc func start(_ call: CAPPluginCall) {
        let lang = call.getString("lang") ?? "ko-KR"
        SFSpeechRecognizer.requestAuthorization { st in
            guard st == .authorized else { DispatchQueue.main.async { call.reject("not-allowed") }; return }
            AVAudioSession.sharedInstance().requestRecordPermission { ok in
                DispatchQueue.main.async {
                    guard ok else { call.reject("not-allowed"); return }
                    do { try self.begin(lang); call.resolve() } catch { self.finish(); call.reject("start") }
                }
            }
        }
    }

    private func begin(_ lang: String) throws {
        finish()
        guard let rec = SFSpeechRecognizer(locale: Locale(identifier: lang)), rec.isAvailable else { throw NSError(domain: "galog", code: 1) }
        let s = AVAudioSession.sharedInstance()
        try s.setCategory(.record, mode: .measurement, options: .duckOthers)
        try s.setActive(true, options: .notifyOthersOnDeactivation)
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        if rec.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
        request = req; last = ""
        let input = engine.inputNode
        let fmt = input.outputFormat(forBus: 0)
        input.removeTap(onBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: fmt) { [weak self] buf, _ in self?.request?.append(buf) }
        engine.prepare()
        try engine.start()
        task = rec.recognitionTask(with: req) { [weak self] result, error in
            guard let self = self else { return }
            if let r = result {
                self.last = r.bestTranscription.formattedString
                self.notifyListeners("partial", data: ["text": self.last])
                if r.isFinal { self.notifyListeners("final", data: ["text": self.last]); self.finish() }
            } else if error != nil {
                if self.last.isEmpty { self.notifyListeners("error", data: ["code": "no-speech"]) } else { self.notifyListeners("final", data: ["text": self.last]) }
                self.finish()
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.engine.isRunning { self.engine.stop(); self.engine.inputNode.removeTap(onBus: 0) }
            self.request?.endAudio()
            call.resolve()
        }
    }

    private func finish() {
        if engine.isRunning { engine.stop() }
        engine.inputNode.removeTap(onBus: 0)
        request?.endAudio(); request = nil
        task?.cancel(); task = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}

/// 가록 화면(Capacitor) — 위젯 요약 기능을 붙임
class GalogBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GalogWidgetPlugin())
        bridge?.registerPluginInstance(GalogSpeechPlugin())
    }
}
