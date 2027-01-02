import SwiftUI
import WidgetKit

/// 시계 화면 작은 칸에 들어가는 그림들
extension Status {
    /// "16:00까지" / "16:00 시작"
    var until: String? {
        guard let e = end else { return nil }
        let c = Schedule.calendar.dateComponents([.hour, .minute], from: e)
        let t = Schedule.clock(c.hour! * 60 + c.minute!)
        switch kind {
        case .out, .event, .home: return t + "까지"
        case .moving: return t + " 시작"
        default: return next.map { "\($0.time) \($0.place)" }
        }
    }
    var shortTitle: String { kind == .moving ? "\(place) 가요" : place }
    var closing: String { kind == .done ? "오늘 일정 끝!" : kind == .rest || kind == .free ? "푹 쉬어요" : "" }
    var tint: Color {
        switch kind {
        case .out: return Color(red: 0.55, green: 0.82, blue: 0.97)
        case .event, .rest: return Color(red: 0.98, green: 0.66, blue: 0.80)
        case .moving: return Color(red: 1.0, green: 0.62, blue: 0.25)
        case .home, .gap, .done, .free: return Color(red: 0.55, green: 0.86, blue: 0.67)
        }
    }
}

/// 동그란 칸: 남은 시간이 줄어드는 고리 + 그림글자
struct CircularFace: View {
    var status: Status?
    var body: some View {
        if let s = status, let a = s.start, let b = s.end, a < b {
            ProgressView(timerInterval: a...b, countsDown: true) { EmptyView() } currentValueLabel: { Text(s.emoji).font(.system(size: 20)) }
                .progressViewStyle(.circular)
                .tint(s.tint)
        } else {
            ZStack { AccessoryWidgetBackground(); Text(status?.emoji ?? "🐿️").font(.system(size: 24)) }
        }
    }
}

/// 네모 칸: 지금 있어야 할 곳, 언제까지, 다음
struct RectangularFace: View {
    var status: Status?
    var body: some View {
        if let s = status {
            VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 4) {
                    Text(s.emoji)
                    Text(s.shortTitle).fontWeight(.bold).foregroundStyle(s.tint).widgetAccentable()
                }
                .font(.system(size: 18)).lineLimit(1).minimumScaleFactor(0.6)
                Text(s.until ?? s.closing).font(.system(size: 15, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                if let a = s.start, let b = s.end, a < b {
                    ProgressView(timerInterval: a...b, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                        .progressViewStyle(.linear).tint(s.tint)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        } else {
            Text("🐿️ 앱을 열어 연결해 주세요").font(.system(size: 15)).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
