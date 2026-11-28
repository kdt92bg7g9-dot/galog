import WidgetKit
import SwiftUI
import AppIntents

/// 가록 홈 화면 · 잠금 화면 위젯(2026-11-25 대표 확정 디자인 — 프로젝트 문서 widget-plan)
/// · 위젯: ⑥ 돌봄 대상(새 모양, 2026-11-28 — 맨 앞) · ① 바로 기록 ② 잠금 화면 ③ 오늘 한눈에 ④ 다가오는 일 ⑤ 말로 기록 — 「위젯 편집」에서 가계부 · 반려동물 · 육아 · 부모님을 고름(iOS 17+, 부모님은 2026-11-27).
/// · 누르면 galog://go/… 로 앱을 열고, 앱(SceneDelegate · GalogLink)이 그 기록 창을 엶 — 저장은 늘 이용자가 화면에서.
/// · 숫자는 앱이 화면을 그릴 때 이 휴대폰 안 공간(App Group group.kr.galog.app)에 남긴 요약(datasmith-widget.js)만 읽음 — 서버로 보내지 않음.
/// · ③ · ④ 숫자는 처음에 숨김(「숫자 보이기」를 켜야 보임) — 잠금 화면 · 홈 화면에서 남에게 보일 수 있어서.

private let GROUP = "group.kr.galog.app"
private let ink = Color(red: 0.122, green: 0.106, blue: 0.086)
private let mid = Color(red: 0.42, green: 0.42, blue: 0.43)
private let paper = Color(red: 0.976, green: 0.965, blue: 0.945)
private let seal = Color(red: 0.659, green: 0.263, blue: 0.184)
private let cLedger = Color(red: 0.659, green: 0.263, blue: 0.184)   // 가계부(2026-11-29 새 위젯 — 앱과 같은 색)
private let cPet = Color(red: 0.235, green: 0.353, blue: 0.451)
private let cBaby = Color(red: 0.549, green: 0.290, blue: 0.369)
private let cCal = Color(red: 0.247, green: 0.310, blue: 0.525)
private let sand = Color(red: 0.953, green: 0.933, blue: 0.890)
private let cSenior = Color(red: 0.369, green: 0.478, blue: 0.298)

// MARK: - 서비스 고르기

enum GalogSvc: String, AppEnum {
    case all, ledger, pet, baby
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "서비스"
    static var caseDisplayRepresentations: [GalogSvc: DisplayRepresentation] = [
        .all: "모두(처음 모양)", .ledger: "가계부", .pet: "반려동물", .baby: "육아"
    ]
    var name: String { switch self { case .all: return "바로 기록"; case .ledger: return "가계부"; case .pet: return "반려동물"; case .baby: return "육아" } }
    var color: Color { switch self { case .all: return seal; case .ledger: return cLedger; case .pet: return cPet; case .baby: return cBaby } }
    var home: String { switch self { case .all, .ledger: return "ledger"; case .pet: return "pet"; case .baby: return "baby" } }
}

enum GalogDataSvc: String, AppEnum {
    case ledger, pet, baby
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "서비스"
    static var caseDisplayRepresentations: [GalogDataSvc: DisplayRepresentation] = [.ledger: "가계부", .pet: "반려동물", .baby: "육아"]
    var svc: GalogSvc { switch self { case .ledger: return .ledger; case .pet: return .pet; case .baby: return .baby } }
}

struct QuickIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "바로 기록"
    static var description = IntentDescription("고른 서비스의 기록 창을 바로 엽니다.")
    @Parameter(title: "서비스", default: .all) var svc: GalogSvc
}

struct LockIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "잠금 화면"
    static var description = IntentDescription("잠금 화면에서 기록 창을 바로 엽니다.")
    @Parameter(title: "서비스", default: .ledger) var svc: GalogDataSvc
}

struct DataIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "서비스 · 숫자"
    static var description = IntentDescription("고른 서비스의 숫자를 보여 줍니다. 숫자는 처음에 가려져 있습니다.")
    @Parameter(title: "서비스", default: .ledger) var svc: GalogDataSvc
    @Parameter(title: "숫자 보이기", default: false) var show: Bool
}

// MARK: - 앱이 남긴 요약 읽기

struct Snap {
    let d: [String: Any]
    static func load(_ svc: String) -> Snap? {
        guard let s = UserDefaults(suiteName: GROUP)?.string(forKey: "snap." + svc), let data = s.data(using: .utf8),
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return Snap(d: o)
    }
    func num(_ k: String) -> Double { (d[k] as? NSNumber)?.doubleValue ?? 0 }
    func str(_ k: String) -> String { d[k] as? String ?? "" }
    var days: [Double] { (d["days"] as? [NSNumber])?.map { $0.doubleValue } ?? [] }
    var up: [[String: Any]] { d["up"] as? [[String: Any]] ?? [] }
}

private func won(_ v: Double) -> String {
    let f = NumberFormatter(); f.numberStyle = .decimal; f.locale = Locale(identifier: "ko_KR")
    return f.string(from: NSNumber(value: v.rounded())) ?? "\(Int(v))"
}
private func link(_ key: String) -> URL { URL(string: "galog://go/" + key)! }

// MARK: - 기록 종류

struct Act { let key: String; let label: String; let icon: String }
private func acts(_ s: GalogSvc) -> [(Act, Color)] {
    switch s {
    case .all: return [(Act(key: "plus", label: "직접 기록", icon: "square.and.pencil"), seal), (Act(key: "voice", label: "말로 기록", icon: "mic.fill"), seal), (Act(key: "walk", label: "산책 기록", icon: "pawprint"), cPet)]
    case .ledger: return [(Act(key: "plus", label: "직접 기록", icon: "square.and.pencil"), seal), (Act(key: "expense", label: "지출 기록", icon: "wonsign.circle"), cLedger), (Act(key: "income", label: "수입 기록", icon: "arrow.down.to.line"), cLedger)]
    case .pet: return [(Act(key: "walk", label: "산책 기록", icon: "pawprint"), cPet), (Act(key: "food", label: "밥 기록", icon: "fork.knife"), cPet), (Act(key: "poop", label: "대변 기록", icon: "circle.dotted"), cPet)]
    case .baby: return [(Act(key: "feed", label: "수유 기록", icon: "waterbottle"), cBaby), (Act(key: "diaper", label: "기저귀", icon: "drop"), cBaby), (Act(key: "sleep", label: "수면 기록", icon: "moon.zzz"), cBaby)]
    }
}

// MARK: - 타임라인

struct GEntry: TimelineEntry {
    let date: Date
    let svc: GalogSvc
    let show: Bool
    let snap: Snap?
}

struct QuickProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> GEntry { GEntry(date: Date(), svc: .all, show: false, snap: nil) }
    func snapshot(for c: QuickIntent, in context: Context) async -> GEntry { GEntry(date: Date(), svc: c.svc, show: false, snap: nil) }
    func timeline(for c: QuickIntent, in context: Context) async -> Timeline<GEntry> { Timeline(entries: [GEntry(date: Date(), svc: c.svc, show: false, snap: nil)], policy: .never) }
}

struct LockProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> GEntry { GEntry(date: Date(), svc: .ledger, show: false, snap: nil) }
    func snapshot(for c: LockIntent, in context: Context) async -> GEntry { GEntry(date: Date(), svc: c.svc.svc, show: false, snap: nil) }
    func timeline(for c: LockIntent, in context: Context) async -> Timeline<GEntry> { Timeline(entries: [GEntry(date: Date(), svc: c.svc.svc, show: false, snap: nil)], policy: .never) }
}

struct DataProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> GEntry { GEntry(date: Date(), svc: .ledger, show: false, snap: nil) }
    func snapshot(for c: DataIntent, in context: Context) async -> GEntry {
        GEntry(date: Date(), svc: c.svc.svc, show: context.isPreview ? true : c.show, snap: Snap.load(c.svc.rawValue))
    }
    func timeline(for c: DataIntent, in context: Context) async -> Timeline<GEntry> {
        let e = GEntry(date: Date(), svc: c.svc.svc, show: c.show, snap: Snap.load(c.svc.rawValue))
        // 앱이 화면을 그릴 때마다 새로 그리게 하고(reloadAllTimelines), 날이 바뀌는 것만 따로 챙김
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        return Timeline(entries: [e], policy: .after(next))
    }
}

// MARK: - 공통 조각

struct Head: View {
    let svc: GalogSvc; var right: String = ""; var onColor = false
    var body: some View {
        HStack(spacing: 4) {
            Text("家").font(.system(size: 15, weight: .semibold, design: .serif))
            Text(svc.name).font(.system(size: 12, weight: .heavy))
            Circle().fill(onColor ? Color.white : svc.color).frame(width: 5, height: 5)
            Spacer(minLength: 0)
            if !right.isEmpty { Text(right).font(.system(size: 11, weight: .bold)).opacity(0.55) }
        }.foregroundColor(onColor ? .white : ink)
    }
}

struct Hidden: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text("숫자 숨김").font(.system(size: 11, weight: .bold)).foregroundColor(mid)
            Text("••••••").font(.system(size: 24, weight: .black)).foregroundColor(ink.opacity(0.35)).kerning(3)
            Text("위젯 편집에서 「숫자 보이기」").font(.system(size: 10)).foregroundColor(mid)
        }
    }
}

struct Empty: View {
    let text: String
    var body: some View { Text(text).font(.system(size: 11, weight: .semibold)).foregroundColor(mid).fixedSize(horizontal: false, vertical: true) }
}

// MARK: - ① 바로 기록

struct QuickView: View {
    @Environment(\.widgetFamily) var family
    let e: GEntry
    var body: some View {
        if family == .systemSmall { small } else { medium }
    }
    @ViewBuilder var small: some View {
        if e.svc == .all { twoWay } else { one }
    }
    /// 「직접 기록 · 말로 기록」 두 갈래(2026-11-29 — 앱 아래 메뉴 ＋ 와 같은 두 갈래)
    var twoWay: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 5) { Text("家").font(.system(size: 13, weight: .semibold, design: .serif)).foregroundColor(.white).frame(width: 18, height: 18).background(RoundedRectangle(cornerRadius: 5).fill(seal)); Text("바로 기록").font(.system(size: 11, weight: .heavy)).foregroundColor(mid) }
            Link(destination: link("plus")) {
                HStack(spacing: 5) { Image(systemName: "square.and.pencil").font(.system(size: 13, weight: .bold)); Text("직접 기록").font(.system(size: 14, weight: .heavy)) }
                    .foregroundColor(.white).frame(maxWidth: .infinity, maxHeight: .infinity).background(RoundedRectangle(cornerRadius: 14).fill(seal))
            }
            Link(destination: link("voice")) {
                HStack(spacing: 5) { Image(systemName: "mic.fill").font(.system(size: 13, weight: .bold)); Text("말로 기록").font(.system(size: 14, weight: .heavy)) }
                    .foregroundColor(ink).frame(maxWidth: .infinity, maxHeight: .infinity).background(RoundedRectangle(cornerRadius: 14).fill(sand))
            }
        }
        .padding(12)
        .containerBackground(for: .widget) { paper }
    }
    var one: some View {
        let a: (Act, Color) = acts(e.svc)[0]
        return VStack(alignment: .leading, spacing: 0) {
            Head(svc: e.svc == .all ? .all : e.svc, onColor: true)
            Spacer(minLength: 0)
            Image(systemName: a.0.icon).font(.system(size: 24, weight: .semibold))
            Text(a.0.label).font(.system(size: 16, weight: .heavy)).padding(.top, 6)
            Text(e.svc == .all ? "가계부 · 반려동물 · 육아" : "누르면 바로 열립니다").font(.system(size: 10)).opacity(0.8).lineLimit(1).minimumScaleFactor(0.7).padding(.top, 2)
        }
        .foregroundColor(.white)
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(for: .widget) { a.1 }
        .widgetURL(link(a.0.key))
    }
    var medium: some View {
        let list = acts(e.svc)
        return VStack(alignment: .leading, spacing: 8) {
            Head(svc: e.svc)
            HStack(spacing: 8) {
                ForEach(Array(list.enumerated()), id: \.offset) { i, it in
                    Link(destination: link(it.0.key)) {
                        VStack(spacing: 7) {
                            ZStack {
                                RoundedRectangle(cornerRadius: 13).fill(i == 0 ? Color.white.opacity(0.18) : it.1)
                                Image(systemName: it.0.icon).font(.system(size: 19, weight: .semibold)).foregroundColor(.white)
                            }.frame(width: 42, height: 42)
                            Text(it.0.label).font(.system(size: 12, weight: .bold)).foregroundColor(i == 0 ? .white : ink).lineLimit(1).minimumScaleFactor(0.8)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(RoundedRectangle(cornerRadius: 16).fill(i == 0 ? it.1 : Color.white))
                    }
                }
            }
        }
        .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 12)
        .containerBackground(for: .widget) { paper }
    }
}

// MARK: - ② 잠금 화면

struct LockView: View {
    @Environment(\.widgetFamily) var family
    let e: GEntry
    var body: some View {
        let a = acts(e.svc)[0].0
        Group {
            if family == .accessoryCircular {
                ZStack { AccessoryWidgetBackground(); Image(systemName: a.icon).font(.system(size: 22, weight: .semibold)) }
            } else if family == .accessoryInline {
                Label(a.label, systemImage: a.icon)
            } else {
                VStack(alignment: .leading, spacing: 2) {
                    Label(a.label, systemImage: a.icon).font(.system(size: 15, weight: .bold))
                    Text("가록 · " + e.svc.name).font(.system(size: 12)).opacity(0.75)
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .containerBackground(for: .widget) { Color.clear }
        .widgetURL(link(a.key))
    }
}

// MARK: - ③ 오늘 한눈에

struct TodayView: View {
    let e: GEntry
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if e.svc == .ledger || !e.show || e.snap == nil { Head(svc: e.svc); Spacer(minLength: 0) }
            if !e.show { Hidden() }
            else if let s = e.snap { content(s) }
            else { Empty(text: "가록 앱을 한 번 열면 여기에 숫자가 보입니다.") }
        }
        .containerBackground(for: .widget) { paper }
        .widgetURL(link(e.svc.home))
    }
    @ViewBuilder func content(_ s: Snap) -> some View {
        switch e.svc {
        case .pet:
            /* 다이어리 칸(2026-11-29 새 위젯): 이름 동그라미 · 오늘 산책 분 · 오늘 기록 건 */
            DiaryBody(name: s.str("name"), kind: "반려동물 · 오늘", col: cPet, a: ("산책", "\(Int(s.num("walkMin")))분"), b: ("기록", "\(Int(s.num("n")))건"))
        case .baby:
            if s.num("mom") > 0 || s.num("none") > 0 {
                Empty(text: "영유아 기록장을 고르면 수유 · 잠이 보입니다.")
            } else {
                DiaryBody(name: s.str("name"), kind: "영유아 · 오늘", col: cBaby, a: ("수유", "\(Int(s.num("feeds")))회"), b: ("잠", (s.num("sleepH") == s.num("sleepH").rounded() ? "\(Int(s.num("sleepH")))" : String(format: "%.1f", s.num("sleepH"))) + "시간"))
            }
        default:
            let sp = s.num("spend"), pv = s.num("prev")
            VStack(alignment: .leading, spacing: 2) {
                Text("\(Int(s.num("month")))월 쓴 돈 ›").font(.system(size: 11, weight: .bold)).foregroundColor(mid)
                HStack(alignment: .firstTextBaseline, spacing: 1) {
                    Text(won(sp)).font(.system(size: 22, weight: .black)).foregroundColor(ink).lineLimit(1).minimumScaleFactor(0.6)
                    Text("원").font(.system(size: 12, weight: .heavy)).foregroundColor(ink)
                }
                if pv > 0 && sp > 0 {
                    let pct = Int(((sp - pv) / pv * 100).rounded())
                    tag((pct >= 0 ? "▲ " : "▼ ") + "\(abs(pct))% 전월 대비")
                }
                bars(s.days).padding(.top, 5)
            }
        }
    }
    func tag(_ t: String) -> some View {
        Text(t).font(.system(size: 10, weight: .heavy)).foregroundColor(e.svc.color)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(RoundedRectangle(cornerRadius: 8).fill(e.svc.color.opacity(0.1))).padding(.top, 4)
    }
    func ring(_ v: Double, _ label: String) -> some View {
        VStack(spacing: 2) {
            ZStack {
                Circle().stroke(e.svc.color.opacity(0.15), lineWidth: 4)
                Circle().trim(from: 0, to: v > 0 ? 1 : 0).stroke(e.svc.color, style: StrokeStyle(lineWidth: 4, lineCap: .round)).rotationEffect(.degrees(-90))
                Text("\(Int(v))").font(.system(size: 13, weight: .black)).foregroundColor(ink)
            }.frame(width: 38, height: 38)
            Text(label).font(.system(size: 10, weight: .semibold)).foregroundColor(mid)
        }
    }
    func bars(_ d: [Double]) -> some View {
        let mx = max(d.max() ?? 0, 1)
        return HStack(alignment: .bottom, spacing: 3) {
            ForEach(Array(d.enumerated()), id: \.offset) { i, v in
                RoundedRectangle(cornerRadius: 2).fill(i == d.count - 1 ? e.svc.color : e.svc.color.opacity(0.35))
                    .frame(height: max(3, CGFloat(v / mx) * 22))
            }
        }.frame(height: 22, alignment: .bottom)
    }
}

// MARK: - ④ 다가오는 일

struct UpView: View {
    let e: GEntry
    /// 다가오는 일(2026-11-29 새 위젯): 이번 주 달력 줄 + 앞으로의 일정 · 접종 · 검진 · 갚을 날 두 줄(가계부 · 반려동물 · 육아를 날짜순으로 합침)
    var items: [(Int, String, Color)] {
        var L: [(Int, String, Color)] = []
        if let s = Snap.load("ledger") {
            for o in (s.d["ev"] as? [[String: Any]] ?? []) { L.append(((o["dd"] as? NSNumber)?.intValue ?? 0, o["t"] as? String ?? "", cCal)) }
            for o in s.up { L.append(((o["dd"] as? NSNumber)?.intValue ?? 0, o["t"] as? String ?? "", cLedger)) }
        }
        if let s = Snap.load("pet") { for o in s.up { L.append(((o["dd"] as? NSNumber)?.intValue ?? 0, o["t"] as? String ?? "", cPet)) } }
        if let s = Snap.load("baby") { for o in s.up { L.append(((o["dd"] as? NSNumber)?.intValue ?? 0, o["t"] as? String ?? "", cBaby)) } }
        return L.filter { $0.0 >= 0 && !$0.1.isEmpty }.sorted { $0.0 < $1.0 }
    }
    var body: some View {
        let wk = (Snap.load("ledger")?.d["wk"] as? [[String: Any]]) ?? []
        let L = items
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 5) {
                Text("家").font(.system(size: 13, weight: .semibold, design: .serif)).foregroundColor(.white).frame(width: 18, height: 18).background(RoundedRectangle(cornerRadius: 5).fill(cCal))
                Text("다가오는 일 · 이번 주").font(.system(size: 11, weight: .heavy)).foregroundColor(mid)
                Spacer(minLength: 0)
                if e.show && !L.isEmpty { Text("\(L.count)건").font(.system(size: 11, weight: .bold)).foregroundColor(mid) }
            }
            if !wk.isEmpty {
                let W = ["일", "월", "화", "수", "목", "금", "토"]
                HStack(spacing: 2) {
                    ForEach(Array(wk.prefix(7).enumerated()), id: \.offset) { i, o in
                        let on = ((o["on"] as? NSNumber)?.intValue ?? 0) == 1, has = ((o["has"] as? NSNumber)?.intValue ?? 0) == 1
                        VStack(spacing: 1) {
                            Text(W[i]).font(.system(size: 9, weight: .semibold)).opacity(0.7)
                            Text("\((o["d"] as? NSNumber)?.intValue ?? 0)").font(.system(size: 12, weight: .heavy))
                            Circle().fill(has ? (on ? Color.white : cCal) : Color.clear).frame(width: 4, height: 4)
                        }
                        .foregroundColor(on ? .white : ink)
                        .frame(maxWidth: .infinity).padding(.vertical, 4)
                        .background(RoundedRectangle(cornerRadius: 9).fill(on ? cCal : Color.clear))
                    }
                }
            }
            if !e.show { Text("일정 숨김 · 위젯 편집에서 「숫자 보이기」").font(.system(size: 10.5, weight: .semibold)).foregroundColor(mid) }
            else if L.isEmpty { Empty(text: Snap.load("ledger") == nil ? "가록 앱을 한 번 열면 여기에 다가오는 일이 보입니다." : "앞으로 다가오는 일이 없습니다.") }
            else {
                ForEach(Array(L.prefix(2).enumerated()), id: \.offset) { _, x in
                    HStack(spacing: 6) {
                        Circle().fill(x.2).frame(width: 6, height: 6)
                        Text(x.0 == 0 ? "오늘" : x.0 == 1 ? "내일" : "D-\(x.0)").font(.system(size: 11.5, weight: .heavy)).foregroundColor(ink)
                        Text(x.1).font(.system(size: 11.5, weight: .medium)).foregroundColor(ink).lineLimit(1)
                        Spacer(minLength: 0)
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(12)
        .containerBackground(for: .widget) { paper }
        .widgetURL(link("ledger"))
    }
}

// MARK: - 다이어리 칸 · 오늘 할 일 · 이번 달 지출(2026-11-29 대표 「위젯 이걸로」 — 앱 「오늘」과 같은 모양)

struct DiaryBody: View {
    let name: String; let kind: String; let col: Color; let a: (String, String); let b: (String, String)
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                Text(String(name.replacingOccurrences(of: "(예시) ", with: "").prefix(1))).font(.system(size: 15, weight: .heavy)).foregroundColor(col)
                    .frame(width: 36, height: 36).background(Circle().fill(col.opacity(0.13)))
                VStack(alignment: .leading, spacing: 1) {
                    Text(name.isEmpty ? "다이어리" : name).font(.system(size: 14, weight: .heavy)).foregroundColor(ink).lineLimit(1)
                    Text(kind).font(.system(size: 10)).foregroundColor(mid).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            HStack(spacing: 6) { cell(a); cell(b) }
        }
    }
    func cell(_ x: (String, String)) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(x.1).font(.system(size: 16, weight: .black)).foregroundColor(col).lineLimit(1).minimumScaleFactor(0.6)
            Text(x.0).font(.system(size: 10)).foregroundColor(mid)
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 11).fill(col.opacity(0.12)))
    }
}

struct ShowIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "오늘 할 일"
    static var description = IntentDescription("「오늘」에서 가장 먼저 챙길 일을 봅니다. 처음에는 가려져 있습니다.")
    @Parameter(title: "내용 보이기", default: false) var show: Bool
}

struct SpendIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "이번 달 지출"
    static var description = IntentDescription("나 또는 가족 가계부의 이번 달 지출을 봅니다. 숫자는 처음에 가려져 있습니다.")
    @Parameter(title: "몇 번째 가계부(1 = 나)", default: 1, inclusiveRange: (1, 6)) var index: Int
    @Parameter(title: "숫자 보이기", default: false) var show: Bool
}

struct ShowEntry: TimelineEntry { let date: Date; let show: Bool; let index: Int }

struct TodoProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> ShowEntry { ShowEntry(date: Date(), show: false, index: 1) }
    func snapshot(for c: ShowIntent, in context: Context) async -> ShowEntry { ShowEntry(date: Date(), show: context.isPreview ? true : c.show, index: 1) }
    func timeline(for c: ShowIntent, in context: Context) async -> Timeline<ShowEntry> {
        Timeline(entries: [ShowEntry(date: Date(), show: c.show, index: 1)], policy: .after(Date().addingTimeInterval(1800)))
    }
}

struct SpendProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> ShowEntry { ShowEntry(date: Date(), show: false, index: 1) }
    func snapshot(for c: SpendIntent, in context: Context) async -> ShowEntry { ShowEntry(date: Date(), show: context.isPreview ? true : c.show, index: c.index) }
    func timeline(for c: SpendIntent, in context: Context) async -> Timeline<ShowEntry> {
        Timeline(entries: [ShowEntry(date: Date(), show: c.show, index: c.index)], policy: .after(Date().addingTimeInterval(1800)))
    }
}

struct TodoView: View {
    let e: ShowEntry
    var body: some View {
        let s = Snap.load("todo"), n = Int(s?.num("n") ?? 0)
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 5) {
                Text("家").font(.system(size: 13, weight: .semibold, design: .serif)).frame(width: 18, height: 18).background(RoundedRectangle(cornerRadius: 5).fill(Color.white.opacity(0.25)))
                Text(n > 0 ? "해야 할 일 \(n)건" : "해야 할 일").font(.system(size: 11, weight: .heavy)).padding(.horizontal, 8).padding(.vertical, 3).background(Capsule().fill(Color.white.opacity(0.22)))
            }
            Spacer(minLength: 0)
            if s == nil { Text("가록 앱의 「오늘」을 한 번 열면 여기에 보입니다.").font(.system(size: 11, weight: .semibold)).opacity(0.9) }
            else if !e.show { Text("••••").font(.system(size: 20, weight: .black)).opacity(0.6); Text("위젯 편집에서 「내용 보이기」").font(.system(size: 10)).opacity(0.85).padding(.top, 2) }
            else if n == 0 { Text("오늘 · 내일 챙길 일이 없습니다").font(.system(size: 15, weight: .heavy)).lineLimit(3) }
            else {
                Text(s?.str("t") ?? "").font(.system(size: 16, weight: .heavy)).lineLimit(3).minimumScaleFactor(0.8)
                if let sub = s?.str("sub"), !sub.isEmpty { Text(sub).font(.system(size: 10.5)).opacity(0.85).lineLimit(1).padding(.top, 4) }
            }
        }
        .foregroundColor(.white)
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(for: .widget) { seal }
        .widgetURL(link("ledger"))
    }
}

struct SpendView: View {
    let e: ShowEntry
    var body: some View {
        let L = (Snap.load("ledger")?.d["sp"] as? [[String: Any]]) ?? []
        let o: [String: Any]? = L.isEmpty ? nil : L[max(0, min(e.index - 1, L.count - 1))]
        let num = { (k: String) -> Double in (o?[k] as? NSNumber)?.doubleValue ?? 0 }
        let total = num("total"), prev = num("prev"), inc = num("inc"), td = num("today")
        let parts = (o?["parts"] as? [[Any]]) ?? []
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 5) {
                Text("家").font(.system(size: 13, weight: .semibold, design: .serif)).foregroundColor(.white).frame(width: 18, height: 18).background(RoundedRectangle(cornerRadius: 5).fill(seal))
                Text("이번 달 지출 · " + (o?["name"] as? String ?? "나")).font(.system(size: 11, weight: .heavy)).foregroundColor(mid).lineLimit(1)
                Spacer(minLength: 0)
                if e.show && prev > 0 && total > 0 {
                    let df = total - prev
                    Text((df >= 0 ? "↑ " : "↓ ") + "전월 대비 ₩" + won(abs(df))).font(.system(size: 10, weight: .heavy)).foregroundColor(df >= 0 ? Color(red: 0.70, green: 0.15, blue: 0.12) : Color(red: 0.18, green: 0.42, blue: 0.27))
                        .padding(.horizontal, 7).padding(.vertical, 3).background(Capsule().fill((df >= 0 ? Color(red: 0.70, green: 0.15, blue: 0.12) : Color(red: 0.18, green: 0.42, blue: 0.27)).opacity(0.12))).lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            if o == nil { Spacer(minLength: 0); Empty(text: "가록 앱의 가계부를 한 번 열면 여기에 숫자가 보입니다."); Spacer(minLength: 0) }
            else if !e.show { Spacer(minLength: 0); Hidden(); Spacer(minLength: 0) }
            else {
                Text("₩" + won(total)).font(.system(size: 24, weight: .black)).foregroundColor(ink).lineLimit(1).minimumScaleFactor(0.6)
                GeometryReader { g in
                    HStack(spacing: 2) {
                        ForEach(Array(parts.prefix(4).enumerated()), id: \.offset) { _, p in
                            let v = (p.count > 1 ? (p[1] as? NSNumber)?.doubleValue : 0) ?? 0
                            RoundedRectangle(cornerRadius: 3).fill(hexColor(p.count > 2 ? (p[2] as? String ?? "") : "")).frame(width: max(4, total > 0 ? g.size.width * CGFloat(v / total) - 2 : 0))
                        }
                        Spacer(minLength: 0)
                    }
                }.frame(height: 7).background(RoundedRectangle(cornerRadius: 4).fill(sand))
                HStack(spacing: 5) { cell("오늘", "₩" + won(td), ink); cell("수입", "₩" + won(inc), Color(red: 0.18, green: 0.42, blue: 0.27)); cell("남은 돈", (inc - total < 0 ? "-₩" : "₩") + won(abs(inc - total)), ink) }
            }
        }
        .padding(12)
        .containerBackground(for: .widget) { paper }
        .widgetURL(link("ledger"))
    }
    func cell(_ k: String, _ v: String, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(k).font(.system(size: 9.5)).foregroundColor(mid)
            Text(v).font(.system(size: 12, weight: .heavy)).foregroundColor(c).lineLimit(1).minimumScaleFactor(0.6)
        }
        .padding(.horizontal, 7).padding(.vertical, 5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 10).fill(sand))
    }
}

struct GalogTodoWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogTodo", intent: ShowIntent.self, provider: TodoProvider()) { TodoView(e: $0) }
            .configurationDisplayName("오늘 할 일")
            .description("「오늘」에서 가장 먼저 챙길 일과 남은 할 일 수를 봅니다. 처음에는 가려져 있습니다.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

struct GalogSpendWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogSpend", intent: SpendIntent.self, provider: SpendProvider()) { SpendView(e: $0) }
            .configurationDisplayName("이번 달 지출")
            .description("나 또는 가족 가계부의 이번 달 지출 · 오늘 · 수입 · 남은 돈을 봅니다. 숫자는 처음에 가려져 있습니다.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

// MARK: - ⑤ 말로 기록(2026-11-27 대표 「위젯에 한 줄 기록을 음성 인식으로 바로」)
// 누르면 앱이 열리면서 바로 듣기 시작 — 들은 말은 한 줄 기록으로 읽고, 저장 전 「다음과 같이 읽었습니다」 확인. 기록을 읽지 않음.

struct VoiceEntry: TimelineEntry { let date: Date }
struct VoiceProvider: TimelineProvider {
    func placeholder(in context: Context) -> VoiceEntry { VoiceEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (VoiceEntry) -> Void) { completion(VoiceEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<VoiceEntry>) -> Void) { completion(Timeline(entries: [VoiceEntry(date: Date())], policy: .never)) }
}

struct VoiceView: View {
    @Environment(\.widgetFamily) var family
    let e: VoiceEntry
    var body: some View {
        Group {
            if family == .accessoryCircular {
                ZStack { AccessoryWidgetBackground(); Image(systemName: "mic.fill").font(.system(size: 22, weight: .semibold)) }
                    .containerBackground(for: .widget) { Color.clear }
            } else if family == .accessoryRectangular {
                VStack(alignment: .leading, spacing: 2) {
                    Label("말로 기록", systemImage: "mic.fill").font(.system(size: 15, weight: .bold))
                    Text("가록 · 말하면 한 줄 기록").font(.system(size: 12)).opacity(0.75)
                }.frame(maxWidth: .infinity, alignment: .leading)
                .containerBackground(for: .widget) { Color.clear }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 4) { Text("家").font(.system(size: 15, weight: .semibold, design: .serif)); Text("가록").font(.system(size: 12, weight: .heavy)) }
                    Spacer(minLength: 0)
                    ZStack { Circle().fill(Color.white.opacity(0.2)); Image(systemName: "mic.fill").font(.system(size: 22, weight: .semibold)) }.frame(width: 44, height: 44)
                    Text("말로 기록").font(.system(size: 16, weight: .heavy)).padding(.top, 8)
                    Text("「밥 40g」처럼 말합니다").font(.system(size: 10)).opacity(0.85).lineLimit(1).minimumScaleFactor(0.7).padding(.top, 2)
                }
                .foregroundColor(.white)
                .padding(16)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                .containerBackground(for: .widget) { seal }
            }
        }
        .widgetURL(link("voice"))
    }
}


// MARK: - ⑥ 돌봄 대상(2026-11-28 대표 「위젯 새 모양」 — 앱 「오늘」 카드와 같은 모양)
// 앱이 남긴 snap.care: { t: [{ svc, id, name, kind, col, tiles: [{l, v, s}], next: {d, t} }] } — 이용자가 「칸 고르기」로 고른 4칸 그대로.

struct CareIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "돌봄 대상"
    static var description = IntentDescription("「오늘」의 돌봄 대상 카드를 그대로 봅니다. 숫자는 처음에 가려져 있습니다.")
    @Parameter(title: "몇 번째 대상", default: 1, inclusiveRange: (1, 6)) var index: Int
    @Parameter(title: "숫자 보이기", default: false) var show: Bool
}

struct CareT {
    let svc: String, id: String, name: String, kind: String, col: Color
    let tiles: [(String, String, String)]
    let nextD: String, nextT: String
    var url: URL {
        var c = URLComponents(string: "galog://go/t")!
        c.queryItems = [URLQueryItem(name: "s", value: svc), URLQueryItem(name: "i", value: id)]
        return c.url!
    }
}

private func hexColor(_ h: String) -> Color {
    var v: UInt64 = 0
    let t = h.replacingOccurrences(of: "#", with: "")
    guard t.count == 6, Scanner(string: t).scanHexInt64(&v) else { return seal }
    return Color(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
}

private func careList() -> [CareT] {
    guard let s = Snap.load("care"), let arr = s.d["t"] as? [[String: Any]] else { return [] }
    return arr.map { o in
        let tl = (o["tiles"] as? [[String: Any]] ?? []).map { ($0["l"] as? String ?? "", $0["v"] as? String ?? "", $0["s"] as? String ?? "") }
        let nx = o["next"] as? [String: Any]
        return CareT(svc: o["svc"] as? String ?? "", id: o["id"] as? String ?? "", name: o["name"] as? String ?? "", kind: o["kind"] as? String ?? "",
                     col: hexColor(o["col"] as? String ?? ""), tiles: Array(tl.prefix(4)), nextD: nx?["d"] as? String ?? "", nextT: nx?["t"] as? String ?? "")
    }
}

private func dday(_ ymd: String) -> String {
    let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.timeZone = TimeZone.current
    guard let d = f.date(from: String(ymd.prefix(10))) else { return "" }
    let n = Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: Date()), to: Calendar.current.startOfDay(for: d)).day ?? 0
    return n == 0 ? "오늘" : n > 0 ? "D-\(n)" : "지남"
}

struct CareEntry: TimelineEntry { let date: Date; let list: [CareT]; let index: Int; let show: Bool }

struct CareProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> CareEntry { CareEntry(date: Date(), list: [], index: 1, show: false) }
    func snapshot(for c: CareIntent, in context: Context) async -> CareEntry { CareEntry(date: Date(), list: careList(), index: c.index, show: context.isPreview ? true : c.show) }
    func timeline(for c: CareIntent, in context: Context) async -> Timeline<CareEntry> {
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        return Timeline(entries: [CareEntry(date: Date(), list: careList(), index: c.index, show: c.show)], policy: .after(next))
    }
}

struct CareHead: View {
    let t: CareT
    var body: some View {
        HStack(spacing: 7) {
            ZStack { Circle().fill(t.col); Text(String(t.name.prefix(1))).font(.system(size: 12, weight: .heavy)).foregroundColor(.white) }.frame(width: 24, height: 24)
            Text(t.name).font(.system(size: 14, weight: .heavy)).foregroundColor(ink).lineLimit(1)
            Spacer(minLength: 0)
            Text(t.kind).font(.system(size: 10, weight: .heavy)).foregroundColor(.white)
                .padding(.horizontal, 7).padding(.vertical, 3).background(Capsule().fill(t.col))
        }
    }
}

struct CareTile: View {
    let tile: (String, String, String); let col: Color; let show: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(tile.0).font(.system(size: 10, weight: .bold)).foregroundColor(mid).lineLimit(1)
            Text(show ? tile.1 : "••").font(.system(size: 17, weight: .black)).foregroundColor(show ? col : ink.opacity(0.3)).lineLimit(1).minimumScaleFactor(0.6)
            if show && !tile.2.isEmpty { Text(tile.2).font(.system(size: 9)).foregroundColor(mid).lineLimit(1) }
        }
        .padding(.horizontal, 8).padding(.vertical, 7)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(RoundedRectangle(cornerRadius: 12).fill(Color.white))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(ink.opacity(0.08), lineWidth: 1))
    }
}

struct CareBlock: View {
    let t: CareT; let show: Bool; var cols = 4
    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            CareHead(t: t)
            if t.tiles.isEmpty {
                Empty(text: "오늘 기록이 아직 없습니다")
            } else {
                HStack(spacing: 6) { ForEach(Array(t.tiles.prefix(cols).enumerated()), id: \.offset) { _, x in CareTile(tile: x, col: t.col, show: show) } }
            }
            if !t.nextD.isEmpty && show {
                HStack(spacing: 6) {
                    Text(dday(t.nextD)).font(.system(size: 11, weight: .black)).foregroundColor(t.col)
                    Text(t.nextT).font(.system(size: 11, weight: .semibold)).foregroundColor(ink).lineLimit(1)
                    Spacer(minLength: 0)
                }
            }
        }
    }
}

struct CareView: View {
    @Environment(\.widgetFamily) var family
    let e: CareEntry
    var body: some View {
        let L = e.list, i = max(0, min(e.index - 1, max(L.count - 1, 0)))
        Group {
            if L.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 4) { Text("家").font(.system(size: 15, weight: .semibold, design: .serif)); Text("돌봄 대상").font(.system(size: 12, weight: .heavy)) }.foregroundColor(ink)
                    Spacer(minLength: 0)
                    Empty(text: "가록 앱의 「오늘」을 한 번 열면 여기에 돌봄 대상이 보입니다.")
                    Spacer(minLength: 0)
                }.widgetURL(URL(string: "galog://go/ledger")!)
            } else if family == .systemSmall {
                let t = L[i]
                VStack(alignment: .leading, spacing: 6) {
                    CareHead(t: t)
                    VStack(spacing: 6) { ForEach(Array(t.tiles.prefix(2).enumerated()), id: \.offset) { _, x in CareTile(tile: x, col: t.col, show: e.show) } }
                }.widgetURL(t.url)
            } else if family == .systemLarge {
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(L.dropFirst(i).prefix(3).enumerated()), id: \.offset) { _, t in
                        Link(destination: t.url) { CareBlock(t: t, show: e.show) }
                    }
                    Spacer(minLength: 0)
                }
            } else {
                let t = L[i]
                CareBlock(t: t, show: e.show).widgetURL(t.url)
            }
        }
        .padding(12)
        .containerBackground(for: .widget) { paper }
    }
}

struct GalogCareWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogCare", intent: CareIntent.self, provider: CareProvider()) { CareView(e: $0) }
            .configurationDisplayName("돌봄 대상")
            .description("「오늘」의 돌봄 대상 카드(고른 칸 4개 · 다가오는 일)를 봅니다. 누르면 그 대상 화면이 열립니다.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
            .contentMarginsDisabled()
    }
}

// MARK: - 위젯 묶음

struct GalogQuickWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogQuick", intent: QuickIntent.self, provider: QuickProvider()) { QuickView(e: $0) }
            .configurationDisplayName("바로 기록")
            .description("누르면 고른 서비스의 기록 창이 바로 열립니다.")
            .supportedFamilies([.systemSmall, .systemMedium])
            .contentMarginsDisabled()
    }
}

struct GalogLockWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogLock", intent: LockIntent.self, provider: LockProvider()) { LockView(e: $0) }
            .configurationDisplayName("잠금 화면 바로 기록")
            .description("잠금 화면에서 기록 창을 바로 엽니다.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct GalogTodayWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogToday", intent: DataIntent.self, provider: DataProvider()) { TodayView(e: $0) }
            .configurationDisplayName("다이어리")
            .description("반려동물 · 영유아의 오늘 기록(또는 가계부 이번 달 지출)을 봅니다. 숫자는 처음에 가려져 있습니다.")
            .supportedFamilies([.systemSmall])
    }
}

struct GalogUpWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "GalogUp", intent: DataIntent.self, provider: DataProvider()) { UpView(e: $0) }
            .configurationDisplayName("다가오는 일")
            .description("이번 주 달력과 다가오는 일정 · 접종 · 검진 · 갚을 날을 봅니다. 처음에 가려져 있습니다.")
            .supportedFamilies([.systemMedium])
            .contentMarginsDisabled()
    }
}

struct GalogVoiceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GalogVoice", provider: VoiceProvider()) { VoiceView(e: $0) }
            .configurationDisplayName("말로 기록")
            .description("누르면 바로 듣고, 들은 말을 한 줄 기록으로 읽습니다. 저장 전에 확인합니다.")
            .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular])
            .contentMarginsDisabled()
    }
}

@main
struct GalogWidgets: WidgetBundle {
    var body: some Widget {
        GalogTodoWidget()
        GalogQuickWidget()
        GalogSpendWidget()
        GalogTodayWidget()
        GalogLockWidget()
        GalogUpWidget()
        GalogVoiceWidget()
    }
}
