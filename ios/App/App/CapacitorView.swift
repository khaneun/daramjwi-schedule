import SwiftUI
import Capacitor
import UserNotifications
import AVFoundation
import Security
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
        bridge?.registerPluginInstance(MiAcademyPlugin())
        bridge?.registerPluginInstance(WatchLinkPlugin())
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

/// MI어학원(miedu.co.kr) 숙제·데일리리포트 가져오기.
/// 아이디·비밀번호는 아이폰 키체인에만 저장하고, 웹 화면(JS)에는 넘기지 않아요.
/// JS는 miedu.co.kr/web/home.php 페이지의 HTML만 받아서 직접 읽어요.
@objc(MiAcademyPlugin)
public class MiAcademyPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MiAcademyPlugin"
    public let jsName = "MiAcademy"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "account", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveAccount", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearAccount", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "page", returnType: CAPPluginReturnPromise)
    ]

    private static let base = "https://miedu.co.kr/web/"
    private static let campus = "22" // 평촌캠퍼스
    private static let service = "com.khaneun.daramjwi.miedu"
    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.httpCookieStorage = HTTPCookieStorage.shared
        c.httpShouldSetCookies = true
        c.timeoutIntervalForRequest = 20
        return URLSession(configuration: c)
    }()

    // MARK: 키체인
    private func keychainQuery() -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: Self.service, kSecAttrAccount as String: "login"]
    }
    private func loadAccount() -> (id: String, pass: String)? {
        var q = keychainQuery()
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data,
              let o = try? JSONSerialization.jsonObject(with: data) as? [String: String],
              let id = o["id"], let pass = o["pass"] else { return nil }
        return (id, pass)
    }
    private func clearCookies() {
        let st = HTTPCookieStorage.shared
        (st.cookies ?? []).filter { $0.domain.hasSuffix("miedu.co.kr") }.forEach { st.deleteCookie($0) }
    }

    @objc func account(_ call: CAPPluginCall) {
        if let a = loadAccount() { call.resolve(["has": true, "id": a.id]) } else { call.resolve(["has": false]) }
    }

    @objc func saveAccount(_ call: CAPPluginCall) {
        let id = (call.getString("id") ?? "").trimmingCharacters(in: .whitespaces)
        let pass = call.getString("pass") ?? ""
        guard !id.isEmpty, !pass.isEmpty, let data = try? JSONSerialization.data(withJSONObject: ["id": id, "pass": pass]) else {
            call.reject("아이디와 비밀번호를 넣어 주세요"); return
        }
        SecItemDelete(keychainQuery() as CFDictionary)
        var q = keychainQuery()
        q[kSecValueData as String] = data
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let st = SecItemAdd(q as CFDictionary, nil)
        clearCookies()
        if st == errSecSuccess { call.resolve(["ok": true]) } else { call.reject("키체인에 저장하지 못했어요 (\(st))") }
    }

    @objc func clearAccount(_ call: CAPPluginCall) {
        SecItemDelete(keychainQuery() as CFDictionary)
        clearCookies()
        call.resolve(["ok": true])
    }

    // MARK: 페이지 가져오기 (로그인이 풀려 있으면 저장된 계정으로 다시 로그인)
    private func get(_ url: URL) async throws -> String {
        var r = URLRequest(url: url)
        r.setValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148", forHTTPHeaderField: "User-Agent")
        let (data, _) = try await session.data(for: r)
        return String(data: data, encoding: .utf8) ?? String(decoding: data, as: UTF8.self)
    }
    // 로그인돼 있으면 모든 페이지 위쪽에 로그아웃 버튼(fun_user_logout)이 있어요.
    private func isLoginPage(_ html: String) -> Bool { !html.contains("fun_user_logout") }
    private func form(_ v: String) -> String {
        var ok = CharacterSet.alphanumerics; ok.insert(charactersIn: "-._*")
        return v.addingPercentEncoding(withAllowedCharacters: ok) ?? v
    }
    private func login(_ a: (id: String, pass: String)) async throws {
        var r = URLRequest(url: URL(string: Self.base + "user.login.act.php")!)
        r.httpMethod = "POST"
        r.setValue("application/x-www-form-urlencoded; charset=UTF-8", forHTTPHeaderField: "Content-Type")
        r.setValue(Self.base + "home.php?z=\(Self.campus)&mid=52&go=user.login", forHTTPHeaderField: "Referer")
        r.httpBody = "id=\(form(a.id))&pass=\(form(a.pass))&z=\(Self.campus)&act=login".data(using: .utf8)
        _ = try await session.data(for: r)
    }

    /// query: "go=homework.list&mid=41&start=0" 처럼 home.php 뒤에 붙는 값만 받아요 (z는 여기서 붙여요).
    @objc func page(_ call: CAPPluginCall) {
        let query = call.getString("query") ?? ""
        guard query.range(of: "^[A-Za-z0-9_.=&%-]*$", options: .regularExpression) != nil,
              let url = URL(string: Self.base + "home.php?z=\(Self.campus)&" + query) else { call.reject("잘못된 주소예요"); return }
        Task {
            guard let acc = self.loadAccount() else { call.reject("NO_ACCOUNT"); return }
            do {
                var html = try await self.get(url)
                if self.isLoginPage(html) {
                    try await self.login(acc)
                    html = try await self.get(url)
                    if self.isLoginPage(html) { call.reject("LOGIN_FAILED"); return }
                }
                call.resolve(["html": html])
            } catch {
                call.reject("NETWORK")
            }
        }
    }
}
