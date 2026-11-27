import UIKit
import Capacitor
import AppIntents
import WidgetKit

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
struct GalogWalkIntent: AppIntent {
    static let title: LocalizedStringResource = "산책 기록"
    static let description = IntentDescription("가록 돌봄의 산책 화면을 엽니다.")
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
        guard let svc = call.getString("svc"), ["ledger", "pet", "baby", "senior"].contains(svc),
              let json = call.getString("json"), json.count < 20000 else { call.reject("bad"); return }
        guard let ud = UserDefaults(suiteName: "group.kr.galog.app") else { call.reject("no group"); return }
        ud.set(json, forKey: "snap." + svc)
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

/// 가록 화면(Capacitor) — 위젯 요약 기능을 붙임
class GalogBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GalogWidgetPlugin())
    }
}
