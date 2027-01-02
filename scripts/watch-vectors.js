// 워치(Schedule.swift)가 아이폰 앱(app.js)과 똑같이 계산하는지 보려고, app.js의 답을 표로 뽑아요.
// 쓰기: node scripts/watch-vectors.js > vectors.json  (ios.yml이 아니라 watch-check.yml에서 사용)
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const def = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'default-data.json'), 'utf8'));
// 화면 없이 계산 부분만 실행: 앱이 화면을 그리기 시작하기 전까지
const cut = src.indexOf('/* ---------- 아이 탭 ---------- */');
if (cut < 0) throw new Error('app.js 모양이 바뀌었어요');
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(FakeDate.at); } }
FakeDate.at = Date.now();
const ctx = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, console, Date: FakeDate, Intl, crypto: { getRandomValues: (x) => x }, setTimeout, clearTimeout, window: {}, document: {}, fetch: () => Promise.reject(new Error('x')) };
vm.createContext(ctx);
const head = src.slice(0, cut).replace(/^\(function.*$/m, '').replace(/^\(\(\) => \{$/m, '');
vm.runInContext(head + '\n;globalThis.__run = (d, t) => { data = normalize(d); const s = nowStatus(t); return { place: s.place, type: s.type, moving: !!s.moving, time: s.time, remain: s.remain || "", next: s.next || "", pic: nowPic(s).replace(".png", "") }; };', ctx);

const ev = (o) => Object.assign({}, def, o);
const overlap = JSON.parse(JSON.stringify(def));
overlap.schedule.homeGap = { mon: false, wed: false };
overlap.schedule.week.mon[2].end = '16:20'; // 겹치는 일정
overlap.schedule.week.tue.reverse(); // 순서가 뒤섞인 일정
overlap.schedule.week.wed = overlap.schedule.week.wed.filter((x) => x.type !== 'home');
overlap.schedule.week.thu = [{ start: '15:00', end: '16:00', place: '클라이밍', type: 'academy', icon: '🧗' }, { start: '16:14', end: '17:00', place: '수영', type: 'academy' }, { start: '17:15', end: '18:00', place: '한우리', type: 'academy' }];
overlap.schedule.week.sat = [{ start: '10:00', end: '11:00', place: '공부방', type: 'academy' }];
const sets = {
  basic: def,
  overlap,
  events: ev({ events: [
    { id: 'a', kind: 'time', title: '치과', date: '2027-01-04', start: '15:00', end: '15:40' },
    { id: 'b', kind: 'range', title: '제주 여행', icon: '🏝️', from: '2027-01-05', to: '2027-01-06', skip: true },
    { id: 'c', kind: 'time', title: '비행기', icon: '✈️', date: '2027-01-05', start: '09:00', end: '10:30' },
    { id: 'd', kind: 'range', title: '방학', from: '2027-01-07', to: '2027-01-09', skip: false },
    { id: 'e', kind: 'time', title: '생일 파티', icon: '🎂', date: '2027-01-10', start: '12:00', end: '14:00' }] })
};
const out = [];
for (const [name, d] of Object.entries(sets)) {
  const rows = [];
  for (let day = 4; day <= 10; day++) for (let m = 0; m < 1440; m += 5) {
    FakeDate.at = new Date(2027, 0, day, 0, m).getTime();
    rows.push(Object.assign({ at: [2027, 1, day, Math.floor(m / 60), m % 60] }, ctx.__run(JSON.parse(JSON.stringify(d)), new FakeDate())));
  }
  out.push({ name, data: d, rows });
}
process.stdout.write(JSON.stringify(out));
