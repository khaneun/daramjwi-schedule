import SwiftUI
import Capacitor
import UserNotifications
import AVFoundation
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
        bridge?.registerPluginInstance(SpeakPlugin())
        // 화면이 확대된 채로 남지 않게: 확대 막기 + 키보드가 닫히면 원래 크기로
        if let sv = webView?.scrollView {
            sv.minimumZoomScale = 1
            sv.maximumZoomScale = 1
            sv.bouncesZoom = false
            zoomWatch = sv.observe(\.zoomScale, options: [.new]) { sv, _ in
                if abs(sv.zoomScale - 1) > 0.001 { DispatchQueue.main.async { sv.setZoomScale(1, animated: false) } }
            }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(resetZoom), name: UIResponder.keyboardDidHideNotification, object: nil)
    }

    private var zoomWatch: NSKeyValueObservation?

    @objc private func resetZoom() {
        guard let sv = webView?.scrollView else { return }
        sv.setZoomScale(1, animated: true)
        if sv.contentOffset.x != 0 { sv.setContentOffset(CGPoint(x: 0, y: sv.contentOffset.y), animated: true) }
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct LeaveAlarmMeta: AlarmMetadata {}
#endif

/// 나가기 미리 알림.
/// iOS 26 이상: AlarmKit 알람(무음 모드에서도 울려요). 그보다 낮으면 일반 알림.
@objc(LeaveAlarmPlugin)
public class LeaveAlarmPlugin: CAPPlugin, CAPBridgedPlugin, UNUserNotificationCenterDelegate {
    public let identifier = "LeaveAlarmPlugin"
    public let jsName = "LeaveAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "info", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private static let idsKey = "leaveAlarmIds"

    // 앱을 보고 있을 때도 알림이 위에 뜨게 해요
    override public func load() {
        UNUserNotificationCenter.current().delegate = self
    }

    public func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }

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
                var ids: [String] = []
                var errs: [String] = []
                if state == .authorized {
                for (_, date, title) in items.prefix(40) {
                    let alert = AlarmPresentation.Alert(
                        title: LocalizedStringResource(stringLiteral: title),
                        stopButton: AlarmButton(text: "알았어요", textColor: .white, systemImageName: "checkmark")
                    )
                    let attrs = AlarmAttributes<LeaveAlarmMeta>(presentation: AlarmPresentation(alert: alert), metadata: LeaveAlarmMeta(), tintColor: Color.orange)
                    let id = UUID()
                    let config = AlarmManager.AlarmConfiguration<LeaveAlarmMeta>.alarm(schedule: .fixed(date), attributes: attrs)
                    do { _ = try await mgr.schedule(id: id, configuration: config); ids.append(id.uuidString) } catch { errs.append(String(describing: error)) }
                }
                }
                UserDefaults.standard.set(ids, forKey: Self.idsKey)
                if !ids.isEmpty {
                    call.resolve(["mode": "alarm", "count": ids.count, "auth": "authorized", "error": errs.first ?? ""])
                    return
                }
                // 알람(AlarmKit)이 안 되면 일반 알림으로라도 맞춰요
                let r = await self.scheduleNotifications(items)
                var res = r
                res["alarmAuth"] = state == .authorized ? "authorized" : "denied"
                if let e = errs.first { res["error"] = e }
                call.resolve(res)
                return
            }
            #endif
            call.resolve(await self.scheduleNotifications(items))
        }
    }

    private func scheduleNotifications(_ items: [(String, Date, String)]) async -> [String: Any] {
            let center = UNUserNotificationCenter.current()
            let ok = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            if !ok { return ["mode": "notification", "count": 0, "auth": "denied"] }
            var n = 0
            var err = ""
            for (id, date, title) in items.prefix(60) {
                let c = UNMutableNotificationContent()
                c.title = title
                c.body = "나갈 준비해요!"
                c.sound = .default
                let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
                let req = UNNotificationRequest(identifier: "leave-" + id, content: c, trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false))
                do { try await center.add(req); n += 1 } catch { err = String(describing: error) }
            }
            return ["mode": "notification", "count": n, "auth": "authorized", "error": err]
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

/// 영어 단어 읽어 주기. 아이폰 음성(AVSpeechSynthesizer)으로, 무음 모드에서도 들려요.
@objc(SpeakPlugin)
public class SpeakPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "SpeakPlugin"
    public let jsName = "Speak"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "say", returnType: CAPPluginReturnPromise)
    ]
    private let synth = AVSpeechSynthesizer()

    override public func load() { synth.delegate = self }

    // 다 읽으면 다른 앱 소리를 원래대로 돌려요.
    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        if !synthesizer.isSpeaking { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }

    @objc func say(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let rate = Float(call.getDouble("rate") ?? 0.42)
        DispatchQueue.main.async {
            if text.isEmpty { call.resolve(["ok": false]); return }
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
                try session.setActive(true)
            } catch {
                // 소리 설정을 못 해도 읽기는 시도해요.
            }
            if self.synth.isSpeaking { self.synth.stopSpeaking(at: .immediate) }
            let u = AVSpeechUtterance(string: text)
            u.voice = AVSpeechSynthesisVoice(language: "en-US")
            u.rate = rate
            self.synth.speak(u)
            call.resolve(["ok": true])
        }
    }
}
