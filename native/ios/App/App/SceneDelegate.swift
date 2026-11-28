import UIKit
import Capacitor

/// 앱 아이콘 바로가기 · Siri 단축어가 여는 가록 화면(2026-11-23 앱 심사 대비 — 앱에서만 되는 기능)
enum GalogLink {
    static let base = "https://galog.kr/kr"
    static var pending: URL?
    static func url(for key: String) -> URL? {
        switch key.replacingOccurrences(of: "kr.galog.app.", with: "") {
        case "expense": return URL(string: base + "/ledger/?add=expense")
        case "oneline": return URL(string: base + "/ledger/?add=oneline")
        case "plus": return URL(string: base + "/ledger/?add=plus")   // 위젯 「직접 기록」(2026-11-29) — 아래 메뉴 ＋ 와 같은 창
        case "voice": return URL(string: base + "/ledger/?add=voice")   // 「말로 기록」 위젯 · Siri(2026-11-27) — 열면 바로 듣기
        case "walk": return URL(string: base + "/care/pet/?route=activity")
        /* 홈 화면 위젯(2026-11-25 — 가계부 · 반려동물 · 육아 고르게) */
        case "income": return URL(string: base + "/ledger/?add=income")
        case "give": return URL(string: base + "/ledger/?go=give")
        case "ledger": return URL(string: base + "/ledger/")
        case "food": return URL(string: base + "/care/pet/?add=food")
        case "poop": return URL(string: base + "/care/pet/?add=poop")
        case "pet": return URL(string: base + "/care/pet/")
        case "feed": return URL(string: base + "/care/baby/?add=feed")
        case "diaper": return URL(string: base + "/care/baby/?add=diaper")
        case "sleep": return URL(string: base + "/care/baby/?add=sleep")
        case "baby": return URL(string: base + "/care/baby/")
        case "med": return URL(string: base + "/care/senior/?add=med")
        case "bp": return URL(string: base + "/care/senior/?add=bp")
        case "clinic": return URL(string: base + "/care/senior/?add=clinic")
        case "senior": return URL(string: base + "/care/senior/")
        default: return nil
        }
    }
    /// 홈 화면 위젯이 여는 주소: galog://go/expense · galog://go/oneline · galog://go/walk
    static func url(fromWidget u: URL) -> URL? {
        guard u.scheme == "galog", u.host == "go" else { return nil }
        if u.lastPathComponent == "t" { return target(u) }
        return url(for: u.lastPathComponent)
    }
    /// 「돌봄 대상」 위젯(2026-11-28): galog://go/t?s=pet&i=<번호> → 그 대상 화면(?pet= · ?kid= · ?p=)
    static func target(_ u: URL) -> URL? {
        let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let s = q.first(where: { $0.name == "s" })?.value ?? "", i = q.first(where: { $0.name == "i" })?.value ?? ""
        let key: [String: (String, String)] = ["pet": ("pet", "pet"), "baby": ("baby", "kid"), "senior": ("senior", "p")]
        guard let k = key[s] else { return URL(string: base + "/home/") }
        var c = URLComponents(string: base + "/care/" + k.0 + "/")
        if !i.isEmpty { c?.queryItems = [URLQueryItem(name: k.1, value: i)] }
        return c?.url
    }
    /// Siri 단축어처럼 앱 밖에서 부를 때: 열 주소를 맡겨 두고 화면에 알림
    static func request(_ key: String) {
        guard let u = url(for: key) else { return }
        pending = u
        NotificationCenter.default.post(name: .galogOpen, object: nil)
    }
}

extension Notification.Name {
    static let galogOpen = Notification.Name("kr.galog.app.open")
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GalogBridgeViewController()   // 위젯 요약 저장(GalogWidget) 기능을 붙인 화면(2026-11-25)
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        NotificationCenter.default.addObserver(self, selector: #selector(openPending), name: .galogOpen, object: nil)
        if let item = connectionOptions.shortcutItem, let u = GalogLink.url(for: item.type) {
            GalogLink.pending = u
        }
        if let ctx = connectionOptions.urlContexts.first, let u = GalogLink.url(fromWidget: ctx.url) {
            GalogLink.pending = u
        }
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        openPending()
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        guard let u = GalogLink.url(for: shortcutItem.type) else { completionHandler(false); return }
        GalogLink.pending = u
        openPending()
        completionHandler(true)
    }

    /// 맡겨 둔 주소가 있으면 화면(웹뷰)에서 엽니다. 화면이 막 만들어진 때를 위해 잠깐 기다립니다.
    @objc func openPending() {
        guard let u = GalogLink.pending else { return }
        GalogLink.pending = nil
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { [weak self] in
            (self?.window?.rootViewController as? CAPBridgeViewController)?.webView?.load(URLRequest(url: u))
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        /* 홈 화면 위젯(galog://go/…) — 그 화면을 열고, 그 밖의 주소(galog://auth 로그인 등)는 원래대로 Capacitor 에 넘김 */
        if let ctx = URLContexts.first, let u = GalogLink.url(fromWidget: ctx.url) {
            GalogLink.pending = u
            openPending()
            return
        }
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
