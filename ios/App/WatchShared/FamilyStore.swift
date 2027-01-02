import Foundation

/// 워치 앱과 시계 화면 작은 칸이 같이 쓰는 저장소.
/// 가족 코드가 있으면 가족 데이터를 인터넷에서 직접 받아 와서, 아이폰이 옆에 없어도 보여요.
enum FamilyStore {
    static let group = "group.com.khaneun.daramjwi"
    static let base = "https://squirrel-schedule-default-rtdb.asia-southeast1.firebasedatabase.app/families/"
    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static var code: String {
        get { defaults.string(forKey: "code") ?? "" }
        set { defaults.set(newValue, forKey: "code") }
    }
    /// 아이폰이 알려 준 코드
    static var phoneCode: String {
        get { defaults.string(forKey: "phoneCode") ?? "" }
        set { defaults.set(newValue, forKey: "phoneCode") }
    }
    static var updatedAt: Double { defaults.double(forKey: "updatedAt") }
    static var lastOK: Date? {
        get { defaults.object(forKey: "lastOK") as? Date }
        set { defaults.set(newValue, forKey: "lastOK") }
    }

    static func clean(_ s: String) -> String { s.uppercased().filter { $0.isASCII && ($0.isLetter || $0.isNumber) } }

    static func load() -> Schedule? {
        #if DEBUG
        // 미리보기 그림을 찍을 때만 쓰는 예시 일정
        if let p = ProcessInfo.processInfo.environment["DEMO_DATA"], let raw = FileManager.default.contents(atPath: p), let v = parse(raw) { return Schedule(data: v.data) }
        #endif
        guard let raw = defaults.data(forKey: "data"), let d = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any] else { return nil }
        return Schedule(data: d)
    }

    /// 서버 모양: { data: {...}, updatedAt: 숫자 }
    static func parse(_ raw: Data) -> (data: [String: Any], updatedAt: Double)? {
        guard let v = (try? JSONSerialization.jsonObject(with: raw)) as? [String: Any], let d = v["data"] as? [String: Any], d["schedule"] is [String: Any] else { return nil }
        return (d, (v["updatedAt"] as? NSNumber)?.doubleValue ?? 0)
    }

    /// 일정에 필요한 것만 저장해요 (숙제, 단어 등은 워치에 두지 않아요)
    @discardableResult
    static func save(_ d: [String: Any], updatedAt: Double) -> Bool {
        var keep: [String: Any] = [:]
        for k in ["schedule", "events"] { if let v = d[k] { keep[k] = v } }
        keep["settings"] = ["kidName": Schedule.str((d["settings"] as? [String: Any])?["kidName"])]
        guard let raw = try? JSONSerialization.data(withJSONObject: keep, options: [.sortedKeys]) else { return false }
        defaults.set(updatedAt, forKey: "updatedAt")
        if raw == defaults.data(forKey: "data") { return false }
        defaults.set(raw, forKey: "data")
        return true
    }

    enum Fetched { case changed, same, notFound, offline }

    /// 가족 코드로 받아 오기. 실패하면 마지막으로 받은 일정을 그대로 둬요.
    static func fetch(code c: String) async -> Fetched {
        guard c.count >= 16, let url = URL(string: base + c + ".json") else { return .notFound }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        req.httpMethod = "GET"
        guard let (raw, res) = try? await URLSession.shared.data(for: req), (res as? HTTPURLResponse)?.statusCode == 200 else { return .offline }
        guard let v = parse(raw) else { return .notFound }
        // 아이폰에서 방금 받은 것이 더 새것이면 덮어쓰지 않아요
        if c == code, v.updatedAt < updatedAt { lastOK = Date(); return .same }
        code = c
        lastOK = Date()
        return save(v.data, updatedAt: v.updatedAt) ? .changed : .same
    }
}
