import Foundation

/// 아이폰 앱(app.js)과 같은 규칙으로 "지금 있어야 할 곳"을 계산해요.
/// app.js의 nowStatus를 고치면 여기도 같이 고쳐야 해요. (scripts/watch-vectors.js로 둘이 같은지 확인)
struct Item: Equatable {
    var start: Int      // 자정부터 몇 분
    var end: Int
    var place: String
    var type: String    // school, academy, home, event
    var icon: String
    var memo: String
    var isHome: Bool { type == "home" }
    var name: String { isHome ? "집" : place }
}

struct DayRange: Equatable { var from: String; var to: String; var title: String; var icon: String; var skip: Bool }

struct Schedule: Equatable {
    static let keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
    static let homeGapMinutes = 15

    var week: [String: [Item]] = [:]
    var homeGapOff: Set<String> = []
    var timed: [String: [Item]] = [:]   // 날짜별 추가 일정
    var ranges: [DayRange] = []
    var kidName = ""

    var isEmpty: Bool { week.values.allSatisfy { $0.isEmpty } && timed.isEmpty && ranges.isEmpty }

    /// 가족 데이터(data)를 너그럽게 읽어요. 모르는 모양은 건너뛰고 앱이 멈추지 않게 해요.
    init?(data d: [String: Any]) {
        guard let sch = d["schedule"] as? [String: Any] else { return nil }
        let w = sch["week"] as? [String: Any] ?? [:]
        let hg = sch["homeGap"] as? [String: Any] ?? [:]
        for k in Self.keys {
            week[k] = (w[k] as? [Any] ?? []).compactMap { $0 as? [String: Any] }.map { x in
                let t = Self.str(x["type"])
                return Item(start: Self.minutes(x["start"], "15:00"), end: Self.minutes(x["end"], "16:00"),
                            place: Self.str(x["place"], "학원"),
                            type: ["school", "academy", "home", "event"].contains(t) ? t : "academy",
                            icon: Self.oneIcon(x["icon"]), memo: Self.str(x["memo"]))
            }
            if (hg[k] as? Bool) == false { homeGapOff.insert(k) }
        }
        for e in (d["events"] as? [Any] ?? []).compactMap({ $0 as? [String: Any] }) {
            let title = String(Self.str(e["title"], "특별 일정").prefix(40))
            if Self.str(e["kind"]) == "range" {
                let from = Self.str(e["from"]), to = Self.str(e["to"])
                guard Self.isDate(from), Self.isDate(to) else { continue }
                ranges.append(DayRange(from: from, to: to, title: title, icon: Self.oneIcon(e["icon"]), skip: (e["skip"] as? Bool) != false))
            } else {
                let date = Self.str(e["date"])
                guard Self.isDate(date) else { continue }
                let icon = Self.oneIcon(e["icon"])
                timed[date, default: []].append(Item(start: Self.minutes(e["start"], "10:00"), end: Self.minutes(e["end"], "11:00"),
                                                     place: title, type: "event", icon: icon.isEmpty ? "📅" : icon, memo: Self.str(e["memo"])))
            }
        }
        kidName = Self.str((d["settings"] as? [String: Any])?["kidName"])
    }

    static func str(_ v: Any?, _ def: String = "") -> String {
        guard let s = v as? String, !s.isEmpty else { return def }
        return s
    }
    static func oneIcon(_ v: Any?) -> String { String(str(v).trimmingCharacters(in: .whitespaces).prefix(1)) }
    static func minutes(_ v: Any?, _ def: String) -> Int {
        let p = str(v, def).split(separator: ":").map { Int($0) ?? 0 }
        return (p.first ?? 0) * 60 + (p.count > 1 ? p[1] : 0)
    }
    static func isDate(_ s: String) -> Bool { s.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil }
    static func clock(_ m: Int) -> String { "\(m / 60):" + String(format: "%02d", m % 60) }
    static func duration(_ m: Int) -> String {
        m >= 60 ? "\(m / 60)시간" + (m % 60 > 0 ? " \(m % 60)분" : "") : "\(m)분"
    }
    static var calendar: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = .current; return c }
    static func ymd(_ d: Date) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    /// 그날 일정 (평소 일정을 쉬는 기간이면 추가 일정만)
    func day(_ date: Date) -> (items: [Item], off: DayRange?, key: String) {
        let ds = Self.ymd(date)
        let key = Self.keys[Self.calendar.component(.weekday, from: date) - 1]
        let off = ranges.first { $0.skip && $0.from <= ds && ds <= $0.to }
        let all = (off == nil ? Self.sorted(week[key] ?? []) : []) + (timed[ds] ?? [])
        return (Self.sorted(all), off, key)
    }
    /// 시작 시간이 같으면 원래 순서를 지켜요 (app.js의 정렬과 같게)
    private static func sorted(_ a: [Item]) -> [Item] {
        a.enumerated().sorted { ($0.element.start, $0.offset) < ($1.element.start, $1.offset) }.map(\.element)
    }

    func status(at date: Date) -> Status {
        let (items, off, key) = day(date)
        let c = Self.calendar.dateComponents([.hour, .minute], from: date)
        let mins = c.hour! * 60 + c.minute!
        let weekend = key == "sat" || key == "sun"
        func inNow(_ i: Item) -> Bool { i.start <= mins && mins < i.end }
        let cur = items.firstIndex { $0.type == "event" && inNow($0) } ?? items.firstIndex(where: inNow)
        let nxt = items.first { $0.start > mins }
        let nxtOut = items.first { $0.start > mins && !$0.isHome }
        let prev = items.last { $0.end <= mins }
        let gap = nxt.map { $0.start - (prev?.end ?? -999) } ?? 999
        let midnight = Self.calendar.startOfDay(for: date)
        // 서머타임이 있는 곳에서도 시계에 보이는 시각과 맞게
        func at(_ m: Int) -> Date { Self.calendar.date(bySettingHour: min(m, 1439) / 60, minute: min(m, 1439) % 60, second: 0, of: midnight) ?? midnight }

        if let ci = cur {
            let it = items[ci]
            let after = ci + 1 < items.count ? items[ci + 1] : nil
            return Status(kind: it.isHome ? .home : it.type == "event" ? .event : .out, place: it.name, icon: it.icon,
                          pic: Pic.now(item: it, hour: c.hour!, weekend: weekend),
                          start: at(it.start), end: at(it.end), minutesLeft: it.end - mins,
                          next: after.map { Next(time: Self.clock($0.start), place: $0.name) })
        }
        if let n = nxt, gap < Self.homeGapMinutes || (homeGapOff.contains(key) && prev != nil && prev?.isHome == false) {
            return Status(kind: .moving, place: n.place, icon: n.icon, pic: "sq-walk", start: prev.map { at($0.end) }, end: at(n.start), minutesLeft: n.start - mins, next: nil)
        }
        let next = nxtOut.map { Next(time: Self.clock($0.start), place: $0.place) }
        let left = nxtOut.map { $0.start - mins }
        let from = prev.map { at($0.end) }
        if let o = off {
            return Status(kind: .rest, place: o.title, icon: o.icon.isEmpty ? "🌴" : o.icon, pic: "sq-beach", start: from, end: nxtOut.map { at($0.start) }, minutesLeft: left, next: next)
        }
        let free = weekend && nxtOut == nil && prev == nil
        return Status(kind: free ? .free : nxtOut == nil ? .done : .gap, place: "집", icon: "🏠",
                      pic: Pic.home(memo: "", icon: "🏠", hour: c.hour!, weekend: weekend),
                      start: from, end: nxtOut.map { at($0.start) }, minutesLeft: left, next: next)
    }

    /// 화면이 바뀌는 시각들 (시계 화면 작은 칸이 그 시각에 맞춰 바뀌게)
    func changes(from: Date, days: Int) -> [Date] {
        var out = Set<Date>()
        let cal = Self.calendar
        for i in 0..<days {
            guard let d = cal.date(byAdding: .day, value: i, to: cal.startOfDay(for: from)) else { continue }
            out.insert(d)
            for m in [6 * 60, 21 * 60] + day(d).items.flatMap({ [$0.start, $0.end] }) where m < 1440 {
                if let t = cal.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: d) { out.insert(t) }
            }
        }
        return out.filter { $0 > from }.sorted()
    }
}

struct Next: Equatable { var time: String; var place: String }

struct Status: Equatable {
    enum Kind: String { case out, event, home, moving, gap, done, free, rest }
    var kind: Kind
    var place: String
    var icon: String
    var pic: String
    var start: Date?
    var end: Date?
    var minutesLeft: Int?
    var next: Next?

    var label: String {
        switch kind {
        case .out, .event: return "지금 있어야 할 곳"
        case .home: return "지금은 집에서"
        case .moving: return "이동해요!"
        case .gap, .done: return "지금은 집으로"
        case .free: return "오늘은 쉬는 날"
        case .rest: return "오늘은 특별한 날"
        }
    }
    /// 남은 시간이 무엇까지인지
    var leftLabel: String {
        switch kind {
        case .out, .event, .home: return "끝나기까지"
        case .moving: return "시작까지"
        default: return "다음 일정까지"
        }
    }
    var emoji: String { kind == .moving ? "🎒" : !icon.isEmpty ? icon : kind == .home ? "🏠" : place.hasPrefix("학교") ? "🏫" : "📚" }
}

/// 상황에 맞는 다람쥐 그림 (app.js의 nowPic, sqPic과 같은 규칙)
enum Pic {
    static func has(_ s: String, _ pattern: String) -> Bool { s.range(of: pattern, options: [.regularExpression, .caseInsensitive]) != nil }
    static func home(memo: String, icon: String, hour: Int, weekend: Bool) -> String {
        if has(memo + " " + icon, "식사|저녁|점심|간식|밥|🍱|🍚|🍙|🥪") { return "sq-eat" }
        if weekend { return "sq-happy" }
        return hour >= 21 || hour < 6 ? "sq-sleep" : "sq-home"
    }
    static func now(item i: Item, hour: Int, weekend: Bool) -> String {
        if i.isHome { return home(memo: i.memo, icon: i.icon, hour: hour, weekend: weekend) }
        if i.type == "school" || i.place.hasPrefix("학교") { return "sq-school" }
        let t = i.place + " " + i.icon
        let rules: [(String, String)] = [
            ("클라이밍|climb|🧗", "sq-climb"), ("수영|swim|🏊", "sq-swim"), ("수학|해법|CMS|math|연산|📐", "sq-math"),
            ("영어|어학원|english|reading|리딩|\\bMI\\b|🔤", "sq-english"), ("독서|논술|한우리|책|도서관|📖|📚", "sq-read"),
            ("미술|그림|drawing|art|🎨|🖍", "sq-art"), ("피아노|piano|🎹", "sq-piano"),
            ("놀이|체육|운동|태권도|축구|줄넘기|playground|🥋|⚽|🛝", "sq-play")
        ]
        return rules.first { has(t, $0.0) }?.1 ?? "sq-happy"
    }
}
