import SwiftUI
import Capacitor
import UserNotifications
#if canImport(AlarmKit)
import AlarmKit
#endif

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AppBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// 앱 안에 직접 넣은 플러그인을 등록해요.
class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LeaveAlarmPlugin())
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct LeaveAlarmMeta: AlarmMetadata {}
#endif

/// 나가기 미리 알림.
/// iOS 26 이상: AlarmKit 알람(무음 모드에서도 울려요). 그보다 낮으면 일반 알림.
@objc(LeaveAlarmPlugin)
public class LeaveAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LeaveAlarmPlugin"
    public let jsName = "LeaveAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private static let idsKey = "leaveAlarmIds"

    private var alarmKitAvailable: Bool {
        if #available(iOS 26.0, *) {
            #if canImport(AlarmKit)
            return true
            #else
            return false
            #endif
        }
        return false
    }

    @objc func info(_ call: CAPPluginCall) {
        Task {
            var res: [String: Any] = ["mode": alarmKitAvailable ? "alarm" : "notification"]
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) {
                switch AlarmManager.shared.authorizationState {
                case .authorized: res["auth"] = "authorized"
                case .denied: res["auth"] = "denied"
                default: res["auth"] = "notDetermined"
                }
                res["count"] = (UserDefaults.standard.stringArray(forKey: Self.idsKey) ?? []).count
                call.resolve(res)
                return
            }
            #endif
            let s = await UNUserNotificationCenter.current().notificationSettings()
            res["auth"] = s.authorizationStatus == .denied ? "denied" : (s.authorizationStatus == .notDetermined ? "notDetermined" : "authorized")
            res["count"] = await UNUserNotificationCenter.current().pendingNotificationRequests().count
            call.resolve(res)
        }
    }

    /// items: [{ id, at (밀리초), title }] — 이전에 잡아 둔 것은 모두 지우고 새로 잡아요.
    @objc func sync(_ call: CAPPluginCall) {
        let raw = call.getArray("items", JSObject.self) ?? []
        let now = Date()
        let items: [(String, Date, String)] = raw.compactMap { o in
            guard let id = o["id"] as? String, let at = (o["at"] as? NSNumber)?.doubleValue, let title = o["title"] as? String else { return nil }
            let d = Date(timeIntervalSince1970: at / 1000)
            return d > now ? (id, d, title) : nil
        }
        Task {
            await self.clearAll()
            if items.isEmpty { call.resolve(["mode": alarmKitAvailable ? "alarm" : "notification", "count": 0, "auth": "skip"]); return }
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) {
                let mgr = AlarmManager.shared
                var state = mgr.authorizationState
                if state == .notDetermined { state = (try? await mgr.requestAuthorization()) ?? .denied }
                if state != .authorized { call.resolve(["mode": "alarm", "count": 0, "auth": "denied"]); return }
                var ids: [String] = []
                for (_, date, title) in items.prefix(40) {
                    let alert = AlarmPresentation.Alert(
                        title: LocalizedStringResource(stringLiteral: title),
                        stopButton: AlarmButton(text: "알았어요", textColor: .white, systemImageName: "checkmark")
                    )
                    let attrs = AlarmAttributes<LeaveAlarmMeta>(presentation: AlarmPresentation(alert: alert), metadata: LeaveAlarmMeta(), tintColor: Color.orange)
                    let id = UUID()
                    let config = AlarmManager.AlarmConfiguration<LeaveAlarmMeta>.alarm(schedule: .fixed(date), attributes: attrs)
                    do { _ = try await mgr.schedule(id: id, configuration: config); ids.append(id.uuidString) } catch { }
                }
                UserDefaults.standard.set(ids, forKey: Self.idsKey)
                call.resolve(["mode": "alarm", "count": ids.count, "auth": "authorized"])
                return
            }
            #endif
            let center = UNUserNotificationCenter.current()
            let ok = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            if !ok { call.resolve(["mode": "notification", "count": 0, "auth": "denied"]); return }
            var n = 0
            for (id, date, title) in items.prefix(60) {
                let c = UNMutableNotificationContent()
                c.title = title
                c.body = "나갈 준비해요!"
                c.sound = .default
                let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
                let req = UNNotificationRequest(identifier: "leave-" + id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false))
                if (try? await center.add(req)) != nil { n += 1 }
            }
            call.resolve(["mode": "notification", "count": n, "auth": "authorized"])
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        Task { await self.clearAll(); call.resolve() }
    }

    private func clearAll() async {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let mgr = AlarmManager.shared
            var ids = Set(UserDefaults.standard.stringArray(forKey: Self.idsKey) ?? [])
            if let list = try? mgr.alarms { list.forEach { ids.insert($0.id.uuidString) } }
            for s in ids { if let u = UUID(uuidString: s) { try? mgr.cancel(id: u) } }
            UserDefaults.standard.set([String](), forKey: Self.idsKey)
        }
        #endif
        let center = UNUserNotificationCenter.current()
        let pending = await center.pendingNotificationRequests()
        center.removePendingNotificationRequests(withIdentifiers: pending.map { $0.identifier }.filter { $0.hasPrefix("leave-") })
    }
}
