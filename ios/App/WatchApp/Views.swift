import SwiftUI

extension Font {
    static func squirrel(_ size: CGFloat) -> Font { .custom("PoorStory-Regular", size: size) }
}

/// 앱 안에 파일로 들어 있는 다람쥐 그림 (웹앱과 같은 파일을 써요)
struct Squirrel: View {
    var name: String
    var body: some View {
        if let p = Bundle.main.path(forResource: name, ofType: "png"), let ui = UIImage(contentsOfFile: p) {
            Image(uiImage: ui).resizable().scaledToFit().accessibilityHidden(true)
        } else { Color.clear }
    }
}

struct RootView: View {
    @EnvironmentObject private var model: WatchModel

    var body: some View {
        #if DEBUG
        if ProcessInfo.processInfo.environment["DEMO_FACE"] != nil { FaceDemo(status: model.schedule?.status(at: Date())) } else { pages }
        #else
        pages
        #endif
    }

    @ViewBuilder private var pages: some View {
        if let s = model.schedule, !s.isEmpty {
            TabView {
                TimelineView(.everyMinute) { t in NowView(status: s.status(at: t.date), kidName: s.kidName) }
                LinkView()
            }
            .tabViewStyle(.verticalPage)
        } else {
            LinkView()
        }
    }
}

/// 지금 있어야 할 곳, 남은 시간, 다음 일정만 크게
struct NowView: View {
    var status: Status
    var kidName: String
    @Environment(\.isLuminanceReduced) private var dim

    private var label: String {
        (status.kind == .out || status.kind == .event) && !kidName.isEmpty ? "\(kidName)가 있어야 할 곳" : status.label
    }

    var body: some View {
        GeometryReader { g in
            let u = g.size.height / 170  // 작은 워치에서는 전체를 같은 비율로 줄여요
            VStack(alignment: .leading, spacing: 6 * u) {
                card(u)
                left(u)
                if let n = status.next {
                    HStack(spacing: 5 * u) {
                        Text("다음").font(.squirrel(14 * u)).padding(.horizontal, 7 * u).padding(.vertical, 1 * u)
                            .background(Capsule().fill(Color.white.opacity(0.2)))
                        Text("\(n.time) \(n.place)").font(.squirrel(20 * u)).lineLimit(1).minimumScaleFactor(0.6)
                    }
                    .foregroundStyle(.white)
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(width: g.size.width, height: g.size.height, alignment: .center)
        }
        .padding(.horizontal, 4)
        .padding(.bottom, 8)
        .ignoresSafeArea(edges: .bottom)
    }

    private func card(_ u: CGFloat) -> some View {
        HStack(spacing: 6 * u) {
            Squirrel(name: status.pic).frame(width: 64 * u, height: 64 * u)
            VStack(alignment: .leading, spacing: 2 * u) {
                Text(label).font(.squirrel(14 * u)).lineLimit(1).minimumScaleFactor(0.6)
                Text(status.place).font(.squirrel(29 * u)).lineLimit(2).minimumScaleFactor(0.5)
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(dim ? status.tint : Color.black.opacity(0.85))
        .padding(.horizontal, 7 * u).frame(maxWidth: .infinity).frame(height: 76 * u)
        .background(RoundedRectangle(cornerRadius: 18 * u).fill(dim ? Color.white.opacity(0.08) : status.tint))
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private func left(_ u: CGFloat) -> some View {
        if let m = status.minutesLeft {
            VStack(alignment: .leading, spacing: 3 * u) {
                HStack(alignment: .firstTextBaseline, spacing: 5 * u) {
                    Text(status.leftLabel).font(.squirrel(14 * u)).foregroundStyle(.white.opacity(0.75))
                    Text(Schedule.duration(m)).font(.squirrel(29 * u)).foregroundStyle(status.tint)
                }
                .lineLimit(1).minimumScaleFactor(0.6)
                if let a = status.start, let b = status.end, a < b {
                    ProgressView(timerInterval: a...b, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                        .progressViewStyle(.linear).tint(status.tint)
                }
            }
            .accessibilityElement(children: .combine)
        } else if !status.closing.isEmpty {
            Text(status.closing).font(.squirrel(26 * u)).foregroundStyle(status.tint)
        }
    }
}

/// 아이폰이나 가족 코드와 연결하는 화면
struct LinkView: View {
    @EnvironmentObject private var model: WatchModel
    @State private var text = ""
    @State private var message = ""
    @State private var busy = false

    private var linked: Bool { !model.code.isEmpty }

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if linked {
                    Text("가족과 연결됐어요").font(.squirrel(20))
                    Text(model.offline ? "지금은 인터넷이 안 돼서 마지막으로 받은 일정을 보여 줘요." : model.lastOK.map { "마지막 확인 " + Self.time($0) } ?? "일정을 받아 오는 중이에요.")
                        .font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                } else {
                    Squirrel(name: "squirrel").frame(height: 48)
                    Text("아이폰의 다람쥐 스케줄 앱을 한 번 열면 저절로 연결돼요.").font(.squirrel(17)).multilineTextAlignment(.center)
                    Text("아이폰 없이 쓰는 워치는 가족 코드를 넣어 주세요.").font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                }
                TextField(linked ? "다른 가족 코드" : "가족 코드 16자", text: $text)
                    .textInputAutocapitalization(.characters).autocorrectionDisabled()
                if !message.isEmpty { Text(message).font(.footnote).foregroundStyle(.orange).multilineTextAlignment(.center) }
                Button(busy ? "확인하는 중" : "연결") {
                    busy = true; message = ""
                    Task {
                        let err = await model.join(text)
                        message = err ?? "연결됐어요!"
                        if err == nil { text = "" }
                        busy = false
                    }
                }
                .disabled(busy || text.isEmpty)
            }
            .padding(.horizontal, 4)
        }
    }

    static func time(_ d: Date) -> String {
        let c = Schedule.calendar.dateComponents([.hour, .minute], from: d)
        return Schedule.clock(c.hour! * 60 + c.minute!)
    }
}

#if DEBUG
/// 미리보기 그림용: 시계 화면 칸을 한자리에서 보기
struct FaceDemo: View {
    var status: Status?
    var body: some View {
        VStack(spacing: 14) {
            RectangularFace(status: status).frame(height: 62).padding(8)
                .background(RoundedRectangle(cornerRadius: 14).fill(Color.white.opacity(0.1)))
            CircularFace(status: status).frame(width: 50, height: 50)
        }
        .padding(.horizontal, 4)
    }
}
#endif
