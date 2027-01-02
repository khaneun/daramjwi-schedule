import Foundation
import Capacitor
import WatchConnectivity

/// 이 아이폰과 연결된 애플워치에 일정과 가족 코드를 보내요.
/// 워치는 이걸 한 번 받으면, 그다음부터는 가족 코드로 직접 일정을 받아 와요.
@objc(WatchLinkPlugin)
public class WatchLinkPlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "WatchLinkPlugin"
    public let jsName = "WatchLink"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise)]

    private var pending: [String: Any]?

    override public func load() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// { code, data(JSON 글), updatedAt }
    @objc func send(_ call: CAPPluginCall) {
        guard let json = call.getString("data"), let raw = json.data(using: .utf8) else { call.reject("data가 없어요"); return }
        let ctx: [String: Any] = ["code": call.getString("code") ?? "", "data": raw, "updatedAt": call.getDouble("updatedAt") ?? 0]
        DispatchQueue.main.async {
            self.pending = ctx
            self.flush()
            call.resolve()
        }
    }

    /// 워치 앱이 아직 없으면 들고 있다가, 설치되면 보내요.
    private func flush() {
        guard let ctx = pending, WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        do { try s.updateApplicationContext(ctx) } catch { CAPLog.print("워치로 보내기 실패: \(error)") }
    }

    public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { self.flush() }
    }
    public func sessionWatchStateDidChange(_ session: WCSession) { DispatchQueue.main.async { self.flush() } }
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    // 다른 워치로 바꿔 찼을 때
    public func sessionDidDeactivate(_ session: WCSession) { session.activate() }
}
