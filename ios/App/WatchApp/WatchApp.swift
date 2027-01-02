import SwiftUI
import WidgetKit
import WatchConnectivity

@main
struct DaramjwiWatchApp: App {
    @StateObject private var model = WatchModel()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView().environmentObject(model)
                .task(id: phase) {
                    // 화면을 보고 있는 동안 1분마다 새 일정 확인
                    while phase == .active && !Task.isCancelled {
                        await model.refresh()
                        try? await Task.sleep(for: .seconds(60))
                    }
                }
        }
    }
}

@MainActor
final class WatchModel: NSObject, ObservableObject {
    @Published var schedule = FamilyStore.load()
    @Published var code = FamilyStore.code
    @Published var lastOK = FamilyStore.lastOK
    @Published var offline = false

    override init() {
        super.init()
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    func refresh() async {
        guard !code.isEmpty else { return }
        apply(await FamilyStore.fetch(code: code))
    }

    /// 워치에서 가족 코드를 직접 넣을 때. 잘 되면 nil, 아니면 아이에게 보여 줄 말
    func join(_ raw: String) async -> String? {
        let c = FamilyStore.clean(raw)
        guard c.count == 16 else { return "가족 코드는 16자예요. 지금은 \(c.count)자예요." }
        let r = await FamilyStore.fetch(code: c)
        switch r {
        case .notFound: return "이 코드로 된 일정이 없어요. 코드를 다시 확인해 주세요."
        case .offline: return "인터넷에 연결되지 않았어요. 잠시 뒤에 다시 해 주세요."
        default: apply(r); WidgetCenter.shared.reloadAllTimelines(); return nil
        }
    }

    private func apply(_ r: FamilyStore.Fetched) {
        offline = r == .offline
        code = FamilyStore.code
        lastOK = FamilyStore.lastOK
        if r == .changed { schedule = FamilyStore.load(); WidgetCenter.shared.reloadAllTimelines() }
    }

    /// 아이폰 앱이 보내 준 일정과 가족 코드
    fileprivate func receive(code c: String, raw: Data, updatedAt: Double) {
        guard let d = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any], d["schedule"] is [String: Any] else { return }
        // 워치에서 직접 넣은 가족 코드는, 연동하지 않은 아이폰이 지우지 못하게 해요
        if c.isEmpty && !FamilyStore.code.isEmpty && FamilyStore.code != FamilyStore.phoneCode { return }
        FamilyStore.phoneCode = c
        let sameFamily = c == FamilyStore.code
        // 워치가 인터넷으로 더 새 일정을 이미 받았으면 그대로 둬요
        if sameFamily && !c.isEmpty && updatedAt < FamilyStore.updatedAt { return }
        FamilyStore.code = c
        code = c
        if FamilyStore.save(d, updatedAt: updatedAt) || !sameFamily {
            schedule = FamilyStore.load()
            WidgetCenter.shared.reloadAllTimelines()
        }
        if !sameFamily { Task { await refresh() } }
    }
}

extension WatchModel: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        take(session.receivedApplicationContext)
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext ctx: [String: Any]) { take(ctx) }

    private nonisolated func take(_ ctx: [String: Any]) {
        guard let raw = ctx["data"] as? Data else { return }
        let code = ctx["code"] as? String ?? ""
        let at = ctx["updatedAt"] as? Double ?? 0
        Task { @MainActor in self.receive(code: code, raw: raw, updatedAt: at) }
    }
}
