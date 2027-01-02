import SwiftUI
import WidgetKit

struct NowEntry: TimelineEntry { let date: Date; let status: Status? }

struct NowProvider: TimelineProvider {
    private static let sample = Status(kind: .out, place: "영어학원", icon: "🔤", pic: "sq-english", start: nil, end: nil, minutesLeft: nil, next: nil)

    func placeholder(in context: Context) -> NowEntry { NowEntry(date: Date(), status: Self.sample) }

    func getSnapshot(in context: Context, completion: @escaping (NowEntry) -> Void) {
        let s = FamilyStore.load()?.status(at: Date())
        completion(NowEntry(date: Date(), status: s ?? (context.isPreview ? Self.sample : nil)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NowEntry>) -> Void) {
        Task {
            // 앱을 열지 않아도 바뀐 일정이 보이게, 30분마다 직접 받아 와요
            let code = FamilyStore.code
            if !code.isEmpty { _ = await FamilyStore.fetch(code: code) }
            let now = Date()
            guard let sch = FamilyStore.load() else {
                completion(Timeline(entries: [NowEntry(date: now, status: nil)], policy: .after(now.addingTimeInterval(3600))))
                return
            }
            // 인터넷이 안 돼도 이틀 동안은 제때 바뀌어요
            let dates = [now] + sch.changes(from: now, days: 2).prefix(60)
            completion(Timeline(entries: dates.map { NowEntry(date: $0, status: sch.status(at: $0)) }, policy: .after(now.addingTimeInterval(30 * 60))))
        }
    }
}

struct NowWidgetView: View {
    @Environment(\.widgetFamily) private var family
    var entry: NowEntry

    private var line: String {
        guard let s = entry.status else { return "다람쥐 스케줄" }
        return [s.shortTitle, s.until ?? s.closing].filter { !$0.isEmpty }.joined(separator: " ")
    }

    var body: some View {
        Group {
            switch family {
            case .accessoryInline: Text((entry.status?.emoji ?? "🐿️") + " " + line)
            case .accessoryRectangular: RectangularFace(status: entry.status)
            case .accessoryCorner: Text(entry.status?.emoji ?? "🐿️").font(.system(size: 26)).widgetLabel(line)
            default: CircularFace(status: entry.status).widgetLabel(line)
            }
        }
        .containerBackground(.clear, for: .widget)
    }
}

@main
struct NowWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "now", provider: NowProvider()) { NowWidgetView(entry: $0) }
            .configurationDisplayName("지금 있어야 할 곳")
            .description("지금 있어야 할 곳과 언제까지인지 보여 줘요.")
            .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}
