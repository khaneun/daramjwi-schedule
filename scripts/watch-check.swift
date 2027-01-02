// 워치 계산이 app.js와 같은지 확인: swiftc ios/App/WatchShared/Schedule.swift scripts/watch-check.swift (main으로)
import Foundation

@main
struct Check {
    static func main() throws {
        let raw = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        let sets = try JSONSerialization.jsonObject(with: raw) as! [[String: Any]]
        var bad = 0, n = 0
        for set in sets {
            let s = Schedule(data: set["data"] as! [String: Any])!
            for r in set["rows"] as! [[String: Any]] {
                let a = r["at"] as! [Int]
                let d = Schedule.calendar.date(from: DateComponents(year: a[0], month: a[1], day: a[2], hour: a[3], minute: a[4]))!
                let st = s.status(at: d)
                func js(_ k: String) -> String { r[k] as! String }
                let type = st.kind == .rest ? "event" : st.place == "집" ? "home" : js("type")
                let moving = r["moving"] as! Bool
                var ok = st.place == js("place") && type == js("type") && (st.kind == .moving) == moving && st.pic == js("pic")
                if !js("remain").isEmpty { // 일정 중
                    ok = ok && js("remain") == "끝나기까지 " + Schedule.duration(st.minutesLeft ?? -1)
                    ok = ok && js("next") == (st.next.map { "다음: \($0.time) \($0.place)" } ?? "오늘 일정은 여기까지!")
                } else if moving {
                    ok = ok && js("time").hasSuffix("· " + Schedule.duration(st.minutesLeft ?? -1) + " 남았어요")
                } else if let nx = st.next {
                    ok = ok && js("time").hasSuffix("다음 일정은 \(nx.time) \(nx.place)")
                } else { ok = ok && !js("time").contains("다음 일정은") }
                n += 1
                if !ok { bad += 1; if bad <= 10 { print("다름", set["name"]!, r, st) } }
            }
            // 이틀 치 바뀌는 시각 사이에서는 장소가 그대로인지
            let from = Schedule.calendar.date(from: DateComponents(year: 2027, month: 1, day: 4))!
            let ch = [from] + s.changes(from: from, days: 7)
            for m in stride(from: 0, to: 7 * 1440, by: 5) {
                let t = from.addingTimeInterval(Double(m) * 60)
                let a = s.status(at: t), b = s.status(at: ch.last { $0 <= t }!)
                if a.place != b.place || a.kind != b.kind || a.pic != b.pic || a.next != b.next { bad += 1; if bad <= 10 { print("바뀌는 시각 빠짐", set["name"]!, t, a, b) } }
            }
        }
        print("확인 \(n)개, 다름 \(bad)개")
        exit(bad == 0 && n > 0 ? 0 : 1)
    }
}
