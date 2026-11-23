import WidgetKit
import SwiftUI

/// 가록 홈 화면 위젯(2026-11-23 대표 「위젯 코드 만들자」)
/// 1판: 기록을 바로 여는 단추만 — 앱의 기록을 읽지 않으므로 서버 · App Group 없이 동작합니다.
/// 누르면 galog://go/… 로 앱을 열고, 앱(SceneDelegate · GalogLink)이 그 기록 화면을 엽니다.

struct GalogEntry: TimelineEntry { let date: Date }

struct GalogProvider: TimelineProvider {
    func placeholder(in context: Context) -> GalogEntry { GalogEntry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (GalogEntry) -> Void) { completion(GalogEntry(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<GalogEntry>) -> Void) {
        completion(Timeline(entries: [GalogEntry(date: Date())], policy: .never))
    }
}

private let ink = Color(red: 0.12, green: 0.105, blue: 0.086)
private let paper = Color(red: 0.976, green: 0.965, blue: 0.945)
private let seal = Color(red: 0.659, green: 0.263, blue: 0.184)
private let soft = Color(red: 0.937, green: 0.875, blue: 0.851)

private struct Act: Identifiable { let id: String; let title: String; let symbol: String }
private let acts = [
    Act(id: "expense", title: "지출 기록", symbol: "wonsign.circle"),
    Act(id: "oneline", title: "한 줄 기록", symbol: "square.and.pencil"),
    Act(id: "walk", title: "산책 기록", symbol: "pawprint")
]
private func link(_ id: String) -> URL { URL(string: "galog://go/" + id)! }

struct GalogWidgetView: View {
    @Environment(\.widgetFamily) var family
    var entry: GalogEntry

    var body: some View {
        Group {
            if family == .systemSmall { small } else { medium }
        }
        .modifier(GalogBackground())
    }

    /// 작은 위젯: 누르면 한 줄 기록
    var small: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("家").font(.system(size: 22, weight: .semibold, design: .serif)).foregroundColor(ink)
            Spacer(minLength: 0)
            Image(systemName: "square.and.pencil").font(.system(size: 24, weight: .semibold)).foregroundColor(seal)
            Text("한 줄 기록").font(.system(size: 16, weight: .bold)).foregroundColor(ink)
            Text("점심 9,000 · 산책 30분").font(.system(size: 11)).foregroundColor(ink.opacity(0.6)).lineLimit(1)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(14)
        .widgetURL(link("oneline"))
    }

    /// 중간 위젯: 단추 세 개
    var medium: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 6) {
                Text("家").font(.system(size: 17, weight: .semibold, design: .serif)).foregroundColor(ink)
                Text("가록").font(.system(size: 13, weight: .bold)).foregroundColor(ink.opacity(0.7))
            }
            HStack(spacing: 8) {
                ForEach(acts) { a in
                    Link(destination: link(a.id)) {
                        VStack(spacing: 8) {
                            Image(systemName: a.symbol).font(.system(size: 22, weight: .semibold)).foregroundColor(seal)
                                .frame(width: 46, height: 46).background(soft).clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            Text(a.title).font(.system(size: 12.5, weight: .bold)).foregroundColor(ink).lineLimit(1).minimumScaleFactor(0.8)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .background(Color.white.opacity(0.7))
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                }
            }
        }
        .padding(14)
    }
}

/// iOS 17 부터는 위젯 바탕을 containerBackground 로 정해야 합니다(iOS 15 · 16 은 그대로 바탕색)
struct GalogBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            content.containerBackground(paper, for: .widget)
        } else {
            content.background(paper)
        }
    }
}

@main
struct GalogWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GalogQuick", provider: GalogProvider()) { entry in
            GalogWidgetView(entry: entry)
        }
        .configurationDisplayName("가록 바로 기록")
        .description("지출 · 한 줄 기록 · 산책 기록을 바로 엽니다.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
