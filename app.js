'use strict';
/* 다람쥐스케줄 웹앱
   - 데이터는 이 휴대폰(브라우저) 안에만 저장돼요. 인터넷에 올라가지 않아요.
   - 일정/숙제는 부모 탭에서 고치거나, 설정에서 파일로 가져올 수 있어요. */

const KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const WEEK = [['mon', '월'], ['tue', '화'], ['wed', '수'], ['thu', '목'], ['fri', '금']];
const DAYNAME = { mon: '월', tue: '화', wed: '수', thu: '목', fri: '금', weekend: '주말' };
const TYPE = {
  school: { label: '학교', bg: '#E6EFFD', fg: '#1D4E9E' },
  academy: { label: '학원', bg: '#FDEEDC', fg: '#8F4508' },
  home: { label: '집', bg: '#E3F4EA', fg: '#1F6B40' }
};
const LV = {
  1: { label: '하', bg: '#E3F4EA', fg: '#1F6B40' },
  2: { label: '중', bg: '#FFF1C2', fg: '#6E5200' },
  3: { label: '상', bg: '#FDE4E1', fg: '#A12A1C' }
};
const COLS = [['todo', '할 일', '#EDE6DC', '#5A4A3E'], ['done', '다 했어요', '#E3F4EA', '#1F6B40'], ['hold', '잠깐 멈춤', '#ECE8F6', '#4B3F8C']];
const ST = { todo: '할 일', done: '다 했어요', hold: '잠깐 멈춤' };
const MOVE_LABEL = { todo: '할 일로 옮기기', done: '다 했어요!', hold: '잠깐 멈추기' };
const CARD_COLORS = [
  { bg: '#DDF1FB', fg: '#0B5A7A' }, { bg: '#ECE6FA', fg: '#4B3A8C' }, { bg: '#FFE6DA', fg: '#8F3A12' },
  { bg: '#FFF3C4', fg: '#6E5200' }, { bg: '#FCE4EE', fg: '#8A1F4C' }
];
const HOME_GAP = 15;
const STORE_KEY = 'daramjwi-data-v1';
const PIN_KEY = 'daramjwi-pin';
const STAMP_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'weekend'];

/* ---------- 작은 도구들 ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toMin = (t) => { const p = String(t || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
const short = (t) => { const m = toMin(t); const h = Math.floor(m / 60) % 12 || 12; return h + ':' + String(m % 60).padStart(2, '0'); };
const clock = (d) => { const h = d.getHours(); const hh = h % 12 || 12; return (h < 12 ? '오전 ' : '오후 ') + hh + ':' + String(d.getMinutes()).padStart(2, '0'); };
const uid = () => Math.random().toString(36).slice(2, 9);
const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mondayOf = (d) => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return ymd(m); };
const emptyWeek = () => ({ mon: [], tue: [], wed: [], thu: [], fri: [] });

function emptyData() {
  return { schedule: { version: 1, week: emptyWeek() }, homework: { version: 1, weekOf: mondayOf(new Date()), week: emptyWeek() }, acorns: { pastTotal: 0 }, settings: { kidName: '' } };
}
function normalize(d) {
  const out = emptyData();
  const sw = (d.schedule && d.schedule.week) || {};
  const hw = (d.homework && d.homework.week) || {};
  WEEK.forEach(([k]) => {
    out.schedule.week[k] = (sw[k] || []).map((x) => ({ id: x.id || 's' + uid(), start: x.start || '15:00', end: x.end || '16:00', place: x.place || '학원', type: TYPE[x.type] ? x.type : 'academy', icon: x.icon || '', memo: x.memo || '', bring: x.bring || '' }));
    out.homework.week[k] = (hw[k] || []).map((x) => ({ id: x.id || 'h' + uid(), title: x.title || '숙제', subject: x.subject || '', level: [1, 2, 3].includes(Number(x.level)) ? Number(x.level) : 2, minutes: Number(x.minutes) || 10, status: ST[x.status] ? x.status : 'todo', makeup: !!x.makeup, weekendDone: !!x.weekendDone }));
  });
  if (d.homework && d.homework.weekOf) out.homework.weekOf = d.homework.weekOf;
  if (d.acorns && Number.isFinite(Number(d.acorns.pastTotal))) out.acorns.pastTotal = Number(d.acorns.pastTotal);
  if (d.settings && typeof d.settings.kidName === 'string') out.settings.kidName = d.settings.kidName.slice(0, 20);
  return out;
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(STORE_KEY)); if (d && d.schedule && d.homework) return normalize(d); } catch (e) { /* 처음 */ }
  return emptyData();
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }

let data = load();
const ui = { tab: 'kid', kidTab: 'now', hwDay: null, sel: null, pSeg: 'schedule', pDay: null, form: null, unlocked: false, colorIdx: Math.floor(Math.random() * CARD_COLORS.length), toast: '', celebrate: null };

/* ---------- 계산 ---------- */
function sortedItems(k) { return (data.schedule.week[k] || []).slice().sort((a, b) => toMin(a.start) - toMin(b.start)); }
function makeupList() {
  const out = [];
  WEEK.forEach(([k]) => (data.homework.week[k] || []).forEach((x) => { if (x.makeup && (x.status !== 'done' || x.weekendDone)) out.push(Object.assign({}, x, { day: k })); }));
  return out;
}
function hwList(day) { return day === 'weekend' ? makeupList() : (data.homework.week[day] || []).map((x) => Object.assign({}, x, { day })); }
function stampEarned(day) { return hwList(day).every((x) => x.status === 'done' && (day === 'weekend' || !x.weekendDone)); }
function stamps() { const o = {}; STAMP_DAYS.forEach((d) => { o[d] = stampEarned(d); }); return o; }

function nowStatus(date) {
  const di = date.getDay(); const key = KEYS[di]; const weekend = di === 0 || di === 6;
  const mins = date.getHours() * 60 + date.getMinutes();
  const items = weekend ? [] : sortedItems(key);
  const cur = items.find((i) => toMin(i.start) <= mins && mins < toMin(i.end));
  const nxt = items.find((i) => toMin(i.start) > mins);
  const nxtOut = items.find((i) => toMin(i.start) > mins && i.type !== 'home');
  const prev = items.slice().reverse().find((i) => toMin(i.end) <= mins);
  const gap = nxt ? toMin(nxt.start) - (prev ? toMin(prev.end) : -999) : 999;
  const after = (i) => { const n = items[items.indexOf(i) + 1]; return n ? '다음: ' + short(n.start) + ' ' + (n.type === 'home' ? '집 ' + (n.memo || '') : n.place) : '오늘 일정은 여기까지!'; };
  let s;
  if (cur) {
    const st = toMin(cur.start); const en = toMin(cur.end); const home = cur.type === 'home';
    s = { type: cur.type, icon: cur.icon, label: home ? '지금은 집에서' : (data.settings.kidName ? data.settings.kidName + '가 있어야 할 곳' : '지금 있어야 할 곳'), place: home ? '집' : cur.place, time: short(cur.start) + ' ~ ' + short(cur.end), memo: cur.memo, bring: cur.bring, pct: Math.round(((mins - st) / (en - st)) * 100), remain: '끝나기까지 ' + (en - mins) + '분', next: after(cur) };
  } else if (nxt && gap < HOME_GAP) {
    s = { type: nxt.type, icon: nxt.icon, label: '이동해요! 다음 장소로', place: nxt.place, time: short(nxt.start) + ' 시작 · ' + (toMin(nxt.start) - mins) + '분 남았어요', bring: nxt.bring };
  } else {
    s = { type: 'home', icon: '🏠', label: weekend ? '오늘은 쉬는 날' : '지금은 집으로', place: '집', time: nxtOut ? '다음 일정은 ' + short(nxtOut.start) + ' ' + nxtOut.place : (weekend ? '주말 숙제를 확인해요' : '오늘 일정 끝! 수고했어요') };
  }
  s.tint = s.type === 'home' ? TYPE.home : CARD_COLORS[ui.colorIdx];
  s.items = items.map((i) => { const on = i === cur; const past = toMin(i.end) <= mins; const C = i.type === 'home' ? TYPE.home : CARD_COLORS[ui.colorIdx]; return { text: short(i.start) + ' ' + (i.icon ? i.icon + ' ' : '') + (i.memo || i.place), on, past, C }; });
  s.key = key; s.weekend = weekend;
  return s;
}

/* ---------- 그림 ---------- */
function acornSVG(size, filled) {
  const nut = filled ? '#C98A4B' : 'none'; const cap = filled ? '#8A4B1F' : 'none'; const line = filled ? '#6E3A16' : '#B8A999';
  return '<svg width="' + size + '" height="' + size + '" viewBox="-16 -24 32 48" aria-hidden="true">' +
    '<path d="M-11 -2 C-11 12 -5 20 0 22 C5 20 11 12 11 -2 Z" fill="' + nut + '" stroke="' + (filled ? 'none' : line) + '" stroke-width="1.6" stroke-dasharray="' + (filled ? '' : '3 3') + '"/>' +
    (filled ? '<path d="M-4 4 C-4 11 -2 15 0 16" stroke="#E2B47E" stroke-width="2" fill="none" stroke-linecap="round"/>' : '') +
    '<path d="M-14 -1 C-14 -10 -7 -14 0 -14 C7 -14 14 -10 14 -1 C14 1 12 2 10 2 L-10 2 C-12 2 -14 1 -14 -1 Z" fill="' + cap + '" stroke="' + (filled ? 'none' : line) + '" stroke-width="1.6" stroke-dasharray="' + (filled ? '' : '3 3') + '"/>' +
    '<path d="M0 -14 C0 -18 2 -20 4 -21" stroke="' + line + '" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
}
function squirrelSVG(size, happy) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="다람쥐">' +
    '<path d="M80 104 C108 106 122 78 114 52 C107 30 86 22 76 36 C68 48 80 56 90 60 C100 66 98 84 84 92 Z" fill="#C8742E"/><path d="M88 40 C98 46 106 56 106 70" stroke="#E59A52" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/><ellipse cx="54" cy="90" rx="24" ry="20" fill="#D9853A"/><ellipse cx="54" cy="93" rx="14" ry="13" fill="#FBE3C2"/><path d="M27 30 C24 18 30 10 36 14 C40 17 40 24 38 30 Z" fill="#C8742E"/><path d="M30 27 C29 21 32 17 34 19 C36 21 36 25 35 28 Z" fill="#F4B6A0"/><path d="M81 30 C84 18 78 10 72 14 C68 17 68 24 70 30 Z" fill="#C8742E"/><path d="M78 27 C79 21 76 17 74 19 C72 21 72 25 73 28 Z" fill="#F4B6A0"/><ellipse cx="54" cy="50" rx="32" ry="28" fill="#D9853A"/><ellipse cx="54" cy="60" rx="19" ry="15" fill="#FBE3C2"/>' +
    (happy ? '<path d="M35 50 Q41 42 47 50" stroke="#2A211B" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M61 50 Q67 42 73 50" stroke="#2A211B" stroke-width="3" fill="none" stroke-linecap="round"/>' : '<ellipse cx="41" cy="48" rx="6.2" ry="7.2" fill="#2A211B"/><ellipse cx="67" cy="48" rx="6.2" ry="7.2" fill="#2A211B"/><circle cx="43.3" cy="45.2" r="2.4" fill="#fff"/><circle cx="69.3" cy="45.2" r="2.4" fill="#fff"/><circle cx="39.5" cy="51" r="1.1" fill="#fff"/><circle cx="65.5" cy="51" r="1.1" fill="#fff"/>') +
    '<ellipse cx="31" cy="59" rx="5.5" ry="3.6" fill="#F59A8B" opacity=".75"/><ellipse cx="77" cy="59" rx="5.5" ry="3.6" fill="#F59A8B" opacity=".75"/><ellipse cx="54" cy="56.5" rx="3.2" ry="2.3" fill="#5A3A24"/><path d="M49 61 Q51.5 64 54 61 Q56.5 64 59 61" stroke="#5A3A24" stroke-width="1.7" fill="none" stroke-linecap="round"/><g transform="translate(54 88)"><path d="M-8 -1 C-8 9 -4 14 0 15.5 C4 14 8 9 8 -1 Z" fill="#B9773C"/><path d="M-3 3 C-3 8 -1.5 11 0 12" stroke="#E2B47E" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M-10 -0.5 C-10 -7 -5 -10 0 -10 C5 -10 10 -7 10 -0.5 C10 1 9 2 7 2 L-7 2 C-9 2 -10 1 -10 -0.5 Z" fill="#7A3F15"/><path d="M0 -10 C0 -13 1.5 -14.5 3 -15" stroke="#5A2E10" stroke-width="2" fill="none" stroke-linecap="round"/></g><ellipse cx="42" cy="90" rx="6" ry="4.6" fill="#D9853A"/><ellipse cx="66" cy="90" rx="6" ry="4.6" fill="#D9853A"/><ellipse cx="44" cy="109" rx="8" ry="3.8" fill="#B8651F"/><ellipse cx="64" cy="109" rx="8" ry="3.8" fill="#B8651F"/>' + '</svg>';
}
const kidIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-6 7-6s7 2 7 6"/></svg>';
const lockIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const typeIcon = {
  school: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/></svg>',
  academy: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2"/><path d="M6 21h13"/><path d="M8 7h7"/></svg>',
  home: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>'
};

/* ---------- 아이 탭 ---------- */
function kidTabsHTML() {
  return '<div class="segs" style="padding-top:calc(12px + env(safe-area-inset-top))">' +
    '<button class="seg ' + (ui.kidTab === 'now' ? 'on' : '') + '" data-act="kidTab" data-v="now">지금 일정</button>' +
    '<button class="seg ' + (ui.kidTab === 'hw' ? 'on' : '') + '" data-act="kidTab" data-v="hw">숙제 · 도토리</button></div>';
}
function hasAnySchedule() { return WEEK.some(([k]) => (data.schedule.week[k] || []).length); }

function kidNowHTML() {
  const d = new Date(); const s = nowStatus(d); const T = s.tint;
  let h = '<header class="top" style="padding-top:12px"><div class="date jua">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일</div><div class="clock jua">' + clock(d) + '</div></header>';
  if (!hasAnySchedule()) return h + '<div class="welcome">아직 일정이 없어요.<br>부모 탭에서 일정을 넣거나, 설정에서 일정 파일을 가져와 주세요.</div>';
  h += '<section class="now" style="background:' + T.bg + ';color:' + T.fg + '">' +
    '<div class="now-head"><span>' + esc(s.label) + '</span><span class="pill">' + TYPE[s.type].label + '</span></div>' +
    '<div class="now-main"><div class="now-icon">' + (s.icon ? esc(s.icon) : typeIcon[s.type]) + '</div><div style="min-width:0"><div class="now-place jua">' + esc(s.place) + '</div><div class="now-time">' + esc(s.time) + '</div></div></div>';
  if (s.memo) h += '<div class="now-box">할 일: ' + esc(s.memo) + '</div>';
  if (s.bring) h += '<div class="now-box">준비물: ' + esc(s.bring) + '</div>';
  if (s.pct != null) h += '<div class="bar"><div style="width:' + s.pct + '%;background:' + T.fg + '"></div></div><div class="small">' + esc(s.remain) + '</div>';
  if (s.next) h += '<div class="next">' + esc(s.next) + '</div>';
  h += '</section><div class="chips">';
  if (!s.items.length) h += '<span class="muted" style="font-size:13px">오늘은 학교·학원 일정이 없어요</span>';
  s.items.forEach((c) => { h += '<span class="chip" style="' + (c.on ? 'background:' + c.C.bg + ';color:' + c.C.fg + ';border-color:' + c.C.fg + ';font-weight:700' : c.past ? 'color:#766B62;text-decoration:line-through' : '') + '">' + esc(c.text) + '</span>'; });
  return h + '</div>';
}

function acornBoardHTML() {
  const st = stamps(); const got = STAMP_DAYS.filter((k) => st[k]).length; const all = got === STAMP_DAYS.length;
  const total = data.acorns.pastTotal + got;
  let h = '<section class="box" style="margin:12px 16px 0;align-items:center;text-align:center">' +
    '<div style="display:flex;align-items:center;gap:10px">' + squirrelSVG(84, all) + '<div style="text-align:left"><div class="jua" style="font-size:22px">' + (all ? '도토리를 모두 모았어요!' : '이번 주 도토리 ' + got + ' / 6') + '</div>' +
    '<div class="muted" style="font-size:13px;margin-top:2px">' + (all ? '다람쥐가 정말 기뻐해요. 최고예요!' : '숙제를 다 하면 그날 도토리를 받아요') + '</div>' +
    '<div style="font-size:12px;font-weight:700;color:#8A4B1F;margin-top:4px">지금까지 모은 도토리 ' + total + '개</div></div></div>' +
    '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;width:100%">';
  STAMP_DAYS.forEach((k) => { h += '<div style="display:flex;flex-direction:column;align-items:center;gap:2px">' + acornSVG(40, st[k]) + '<span style="font-size:11px;font-weight:700;color:' + (st[k] ? '#8A4B1F' : '#6B5E55') + '">' + DAYNAME[k] + '</span></div>'; });
  return h + '</div></section>';
}

function kidHwHTML() {
  const d = new Date(); const todayKey = KEYS[d.getDay()]; const isWeekendNow = d.getDay() === 0 || d.getDay() === 6;
  const hwDay = ui.hwDay || (isWeekendNow ? 'weekend' : todayKey);
  const list = hwList(hwDay); const st = stamps();
  let h = acornBoardHTML();
  const left = list.filter((x) => x.status !== 'done');
  const summary = list.length === 0 ? (hwDay === 'weekend' ? '보충할 숙제가 없어요!' : '숙제가 없어요') : left.length ? '남은 숙제 ' + left.length + '개 · 약 ' + left.reduce((a, x) => a + (Number(x.minutes) || 0), 0) + '분' : '다 했어요! 도토리 받았어요';
  h += '<section class="hw"><div class="hw-head"><h2 class="jua">숙제 보드</h2><span class="muted" style="font-size:12px;font-weight:500">' + summary + '</span></div><div class="days">';
  STAMP_DAYS.forEach((k) => {
    const on = k === hwDay; const today = k === todayKey || (k === 'weekend' && isWeekendNow);
    const n = hwList(k).filter((x) => x.status !== 'done').length;
    h += '<button class="day ' + (on ? 'on' : '') + '" data-act="hwDay" data-v="' + k + '"><b>' + DAYNAME[k] + '</b><span>' + (st[k] ? '도토리!' : today ? '오늘' : n + '개 남음') + '</span></button>';
  });
  h += '</div><div class="board">';
  COLS.forEach(([k, label, bg, fg]) => {
    const cards = list.filter((x) => x.status === k);
    h += '<div class="col" data-col="' + k + '" style="background:' + bg + '"><div class="col-head" style="color:' + fg + '"><span>' + label + '</span><span>' + cards.length + '</span></div>';
    cards.forEach((x) => {
      const L = LV[x.level] || LV[2]; const hgt = Math.round(52 + Math.min(x.minutes, 60) * 0.9);
      h += '<button class="card ' + (k === 'done' ? 'done' : '') + '" data-card="' + x.day + '|' + x.id + '|' + (hwDay === 'weekend' ? 'w' : '') + '" style="min-height:' + hgt + 'px">' +
        '<span class="sub">' + (hwDay === 'weekend' ? DAYNAME[x.day] + '요일 · ' : '') + esc(x.subject) + '</span><span class="title">' + esc(x.title) + '</span>' +
        '<span class="meta"><span class="lv" style="background:' + L.bg + ';color:' + L.fg + '">' + L.label + '</span><span>' + x.minutes + '분</span></span></button>';
    });
    if (!cards.length) h += '<div class="empty muted">비어 있어요</div>';
    h += '</div>';
  });
  h += '</div>';
  if (hwDay === 'weekend') h += '<p class="hint" style="color:#4B3F8C;font-weight:700">주중에 못 한 숙제만 모았어요. 토요일이든 일요일이든 다 하면 도토리!</p>';
  return h + '<p class="hint muted">카드를 누르거나 꾹 눌러서 끌어 옮겨요</p></section>';
}

/* ---------- 부모 탭 ---------- */
function gateHTML() {
  return '<div class="gate">' + lockIcon.replace('width="20" height="20"', 'width="40" height="40"') +
    '<h1 class="jua" style="margin:0;font-size:30px">부모 탭</h1><p class="muted" style="margin:0">부모님 비밀번호 4자리를 넣어 주세요</p>' +
    '<input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="비밀번호">' +
    '<button class="btn primary" style="width:200px" data-act="unlock">열기</button></div>';
}
function parentHTML() {
  if (!ui.unlocked) return gateHTML();
  const pDay = ui.pDay || 'mon'; const seg = ui.pSeg;
  let h = '<header class="p-top"><div class="muted" style="font-size:12px;font-weight:500">부모님만 쓰는 곳이에요</div><h1 class="jua">부모 탭</h1></header><div class="segs">';
  [['schedule', '스케줄'], ['homework', '숙제'], ['settings', '설정 · 파일']].forEach(([k, l]) => { h += '<button class="seg ' + (seg === k ? 'on' : '') + '" data-act="pSeg" data-v="' + k + '">' + l + '</button>'; });
  h += '</div>';
  if (seg !== 'settings') {
    h += '<div class="pdays">';
    WEEK.forEach(([k, l]) => { h += '<button class="pday ' + (pDay === k ? 'on' : '') + '" data-act="pDay" data-v="' + k + '">' + l + '</button>'; });
    h += '</div>';
  }
  h += '<div class="list">';
  if (seg === 'schedule') {
    sortedItems(pDay).forEach((r) => {
      const T = TYPE[r.type];
      h += '<div class="item"><div class="t"><span>' + esc(r.start) + '</span><span class="muted" style="font-weight:500">' + esc(r.end) + '</span></div><div class="body"><div class="name">' + (r.icon ? esc(r.icon) + ' ' : '') + esc(r.place) + ' <span class="tag" style="background:' + T.bg + ';color:' + T.fg + '">' + T.label + '</span></div><div class="desc">' + esc([r.memo, r.bring ? '준비물: ' + r.bring : ''].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button class="mini" data-act="editS" data-v="' + r.id + '">수정</button><button class="mini del" data-act="delS" data-v="' + r.id + '">삭제</button></div>';
    });
    h += '<button class="btn dashed" data-act="addS">+ 일정 추가</button><p class="muted" style="margin:4px 0 0;font-size:12px">일정 사이가 15분 이상 비면 아이 화면에 "집", 더 짧으면 "이동해요"로 보여요.</p>';
  } else if (seg === 'homework') {
    (data.homework.week[pDay] || []).forEach((r) => {
      const L = LV[r.level] || LV[2];
      h += '<div class="item"><div class="body"><div class="name">' + esc(r.title) + '</div><div class="desc"><span>' + esc(r.subject) + '</span><span class="tag" style="background:' + L.bg + ';color:' + L.fg + '">' + L.label + '</span><span>' + r.minutes + '분</span><span>· ' + ST[r.status] + (r.makeup ? ' · 안 하면 주말' : '') + '</span></div></div>' +
        '<button class="mini" data-act="editH" data-v="' + r.id + '">수정</button><button class="mini del" data-act="delH" data-v="' + r.id + '">삭제</button></div>';
    });
    h += '<button class="btn dashed" data-act="addH">+ 숙제 추가</button><p class="muted" style="margin:4px 0 0;font-size:12px">"안 하면 주말"에 체크한 숙제는, 주중에 못 하면 아이 화면의 주말 칸에 다시 나와요.</p>';
  } else {
    const got = STAMP_DAYS.filter((k) => stamps()[k]).length;
    h += '<div class="box"><h3>새 주 시작하기</h3><p>이번 주(' + esc(data.homework.weekOf) + ' 시작) 도토리 ' + got + '개를 모은 도토리에 더하고, 모든 숙제를 다시 "할 일"로 돌려요. 숙제 내용은 그대로 남아요.</p><button class="btn primary" data-act="newWeek">새 주 시작</button></div>';
    h += '<div class="box"><h3>파일로 저장 · 가져오기</h3><p>일정과 숙제를 파일 하나로 저장하거나, 저장해 둔 파일을 가져와요. 다른 휴대폰으로 옮길 때도 써요.</p>' +
      '<div class="row2"><button class="btn" data-act="export">파일로 저장</button><label class="btn" style="display:flex;align-items:center;justify-content:center">파일 가져오기<input id="importFile" type="file" accept=".json,application/json,text/plain" style="display:none"></label></div>' +
      '<label class="f">또는 파일 내용을 붙여넣기<textarea id="pasteBox" placeholder="{ &quot;schedule&quot;: ..., &quot;homework&quot;: ... }"></textarea></label><button class="btn" data-act="paste">붙여넣은 내용 가져오기</button></div>';
    h += '<div class="box"><h3>아이 이름</h3><p>"○○가 있어야 할 곳"에 나와요. 예: 다람이</p><div class="row2"><input id="kidName" type="text" maxlength="20" value="' + esc(data.settings.kidName) + '" placeholder="예: 다람이" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px"><button class="btn" data-act="setName">저장</button></div></div>';
    h += '<div class="box"><h3>비밀번호 바꾸기</h3><div class="row2"><input id="newPin" type="password" inputmode="numeric" maxlength="4" placeholder="새 비밀번호 4자리" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px"><button class="btn" data-act="setPin">바꾸기</button></div></div>';
    h += '<div class="box"><h3>지금 저장된 내용</h3><pre class="code">' + esc(exportText()) + '</pre></div>';
    h += '<button class="btn ghostbtn" data-act="lock">부모 탭 잠그기</button>';
  }
  return h + '</div>';
}

/* ---------- 파일 ---------- */
const line = (x) => JSON.stringify(x).replace(/,"/g, ', "').replace(/":/g, '": ');
function exportText() {
  const wk = (week, clean) => WEEK.map(([k], i) => { const arr = week[k] || []; return '      "' + k + '": [' + (arr.length ? '\n' + arr.map((x) => '        ' + line(clean(x))).join(',\n') + '\n      ' : '') + ']' + (i < WEEK.length - 1 ? ',' : ''); }).join('\n');
  const sc = (x) => { const o = { start: x.start, end: x.end, place: x.place, type: x.type }; if (x.icon) o.icon = x.icon; if (x.memo) o.memo = x.memo; if (x.bring) o.bring = x.bring; return o; };
  const hc = (x) => { const o = { id: x.id, title: x.title, subject: x.subject, level: x.level, minutes: x.minutes, status: x.status }; if (x.makeup) o.makeup = true; if (x.weekendDone) o.weekendDone = true; return o; };
  return '{\n  "schedule": {\n    "version": 1,\n    "week": {\n' + wk(data.schedule.week, sc) + '\n    }\n  },\n  "homework": {\n    "version": 1,\n    "weekOf": "' + data.homework.weekOf + '",\n    "week": {\n' + wk(data.homework.week, hc) + '\n    }\n  },\n  "acorns": { "pastTotal": ' + data.acorns.pastTotal + ' },\n  "settings": { "kidName": ' + JSON.stringify(data.settings.kidName) + ' }\n}';
}
function importText(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { toast('파일 내용을 읽을 수 없어요. 모양을 확인해 주세요.'); return; }
  let next;
  if (obj.schedule || obj.homework) next = normalize(Object.assign({}, data, obj));
  else if (obj.week && Object.values(obj.week).some((a) => (a || []).some((x) => x.start))) next = normalize(Object.assign({}, data, { schedule: obj }));
  else if (obj.week) next = normalize(Object.assign({}, data, { homework: obj }));
  if (!next) { toast('일정이나 숙제 파일이 아니에요.'); return; }
  data = next; save(); toast('가져왔어요!'); render();
}
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const file = typeof File !== 'undefined' ? new File([blob], name, { type }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- 겹쳐 뜨는 창 ---------- */
function overlaysHTML() {
  let h = '';
  if (ui.sel) {
    const [day, id, w] = ui.sel; const x = (data.homework.week[day] || []).find((y) => y.id === id);
    if (x) {
      const L = LV[x.level] || LV[2];
      h += '<div class="overlay" data-act="closeSel" data-self="1"><div class="sheet"><div class="muted" style="font-size:13px;font-weight:500">' + DAYNAME[day] + '요일 · ' + esc(x.subject) + ' · ' + L.label + ' · ' + x.minutes + '분</div><div class="jua" style="font-size:26px">' + esc(x.title) + '</div>';
      COLS.forEach(([k, label]) => { h += '<button class="btn ' + (k === x.status ? 'cur' : '') + '" data-act="move" data-v="' + day + '|' + id + '|' + w + '|' + k + '">' + (k === x.status ? label + ' (지금 여기)' : MOVE_LABEL[k]) + '</button>'; });
      h += '<button class="btn ghostbtn" data-act="closeSel">닫기</button></div></div>';
    }
  }
  if (ui.form) {
    const f = ui.form; const dn = DAYNAME[f.day];
    h += '<div class="overlay"><div class="sheet"><h2 class="jua">' + dn + '요일 ' + (f.kind === 's' ? '일정' : '숙제') + ' ' + (f.id ? '수정' : '추가') + '</h2>';
    if (f.kind === 's') {
      h += '<div class="row2"><label class="f">시작<input id="f_start" type="time" value="' + esc(f.start) + '"></label><label class="f">끝<input id="f_end" type="time" value="' + esc(f.end) + '"></label></div>' +
        '<label class="f">종류<select id="f_type">' + ['school', 'academy', 'home'].map((t) => '<option value="' + t + '"' + (f.type === t ? ' selected' : '') + '>' + TYPE[t].label + '</option>').join('') + '</select></label>' +
        '<label class="f">장소 (집이면 비워도 돼요)<input id="f_place" type="text" value="' + esc(f.place) + '" placeholder="예: 해법수학"></label>' +
        '<div class="row2"><label class="f" style="flex:0 0 90px">아이콘<input id="f_icon" type="text" value="' + esc(f.icon) + '" placeholder="📐"></label><label class="f">메모 (예: 저녁 식사)<input id="f_memo" type="text" value="' + esc(f.memo) + '"></label></div>' +
        '<label class="f">준비물<input id="f_bring" type="text" value="' + esc(f.bring) + '" placeholder="없으면 비워두기"></label>';
    } else {
      h += '<label class="f">숙제 이름<input id="f_title" type="text" value="' + esc(f.title) + '" placeholder="예: 연산 2장"></label>' +
        '<label class="f">과목 · 학원<input id="f_subject" type="text" value="' + esc(f.subject) + '" placeholder="예: 해법수학"></label>' +
        '<div class="row2"><label class="f">난이도<select id="f_level">' + [1, 2, 3].map((l) => '<option value="' + l + '"' + (Number(f.level) === l ? ' selected' : '') + '>' + LV[l].label + '</option>').join('') + '</select></label>' +
        '<label class="f">걸리는 시간(분)<input id="f_minutes" type="number" inputmode="numeric" min="5" step="5" value="' + esc(f.minutes) + '"></label></div>' +
        '<label class="check"><input id="f_makeup" type="checkbox"' + (f.makeup ? ' checked' : '') + '>안 하면 주말에 보충하기</label>';
    }
    h += '<div class="row2" style="margin-top:4px"><button class="btn" data-act="cancelForm">취소</button><button class="btn primary" style="flex:2" data-act="saveForm">저장</button></div></div></div>';
  }
  if (ui.celebrate) {
    const k = ui.celebrate; const all = STAMP_DAYS.every((d) => stamps()[d]);
    h += '<div class="overlay" style="align-items:center" data-act="closeCele" data-self="1"><div class="sheet" style="border-radius:28px;margin:20px;align-items:center;text-align:center;gap:8px">' +
      squirrelSVG(120, true) + '<div style="display:flex;gap:4px">' + acornSVG(56, true) + '</div>' +
      '<div class="jua" style="font-size:28px">' + (all ? '도토리를 모두 모았어요!' : DAYNAME[k] + (k === 'weekend' ? ' ' : '요일 ') + '도토리 받았어요!') + '</div>' +
      '<p class="muted" style="margin:0;font-size:15px">' + (all ? '이번 주 숙제를 전부 해냈어요. 다람쥐가 정말 행복해요!' : '숙제를 다 했어요. 정말 잘했어요!') + '</p>' +
      '<button class="btn primary" style="width:100%;margin-top:8px" data-act="closeCele">좋아요!</button></div></div>';
  }
  if (ui.toast) h += '<div class="toast" role="status">' + esc(ui.toast) + '</div>';
  return h;
}

function navHTML() {
  return '<nav class="tabs"><div><button class="tab ' + (ui.tab === 'kid' ? 'on' : '') + '" data-act="tab" data-v="kid">' + kidIcon + '아이</button>' +
    '<button class="tab ' + (ui.tab === 'parent' ? 'on' : '') + '" data-act="tab" data-v="parent">' + lockIcon + '부모</button></div></nav>';
}

function render() {
  const app = document.getElementById('app');
  let main;
  if (ui.tab === 'kid') main = kidTabsHTML() + (ui.kidTab === 'now' ? kidNowHTML() : kidHwHTML());
  else main = parentHTML();
  app.innerHTML = main + navHTML() + overlaysHTML();
  const imp = document.getElementById('importFile');
  if (imp) imp.addEventListener('change', () => { const f = imp.files && imp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => importText(String(r.result)); r.readAsText(f); });
  const pin = document.getElementById('pin');
  if (pin) { pin.addEventListener('input', () => { if (pin.value.length === 4) act.unlock(); }); }
}

let toastTimer = null;
function toast(msg) { ui.toast = msg; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast = ''; render(); }, 2200); }

/* ---------- 동작 ---------- */
function move(day, id, status, weekendBoard) {
  const before = stamps();
  data.homework.week[day] = (data.homework.week[day] || []).map((x) => (x.id === id ? Object.assign({}, x, { status }, weekendBoard ? { weekendDone: status === 'done' } : {}) : x));
  save();
  const after = stamps();
  const newly = STAMP_DAYS.find((k) => after[k] && !before[k]);
  ui.sel = null;
  if (newly && status === 'done') ui.celebrate = newly;
  render();
}
const field = (id) => { const el = document.getElementById(id); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };

const act = {
  tab: (v) => { ui.tab = v; ui.sel = null; ui.form = null; render(); window.scrollTo(0, 0); },
  kidTab: (v) => { ui.kidTab = v; render(); window.scrollTo(0, 0); },
  hwDay: (v) => { ui.hwDay = v; render(); },
  closeSel: () => { ui.sel = null; render(); },
  closeCele: () => { ui.celebrate = null; render(); },
  move: (v) => { const [day, id, w, k] = v.split('|'); move(day, id, k, w === 'w'); },
  unlock: () => { const el = document.getElementById('pin'); const pin = localStorage.getItem(PIN_KEY) || '0903'; if (el && el.value === pin) { ui.unlocked = true; render(); } else if (el && el.value.length === 4) { el.value = ''; toast('비밀번호가 달라요'); } },
  lock: () => { ui.unlocked = false; ui.tab = 'kid'; render(); },
  pSeg: (v) => { ui.pSeg = v; render(); },
  pDay: (v) => { ui.pDay = v; render(); },
  addS: () => { ui.form = { kind: 's', day: ui.pDay || 'mon', id: null, start: '15:00', end: '16:00', type: 'academy', place: '', icon: '', memo: '', bring: '' }; render(); },
  editS: (v) => { const d = ui.pDay || 'mon'; const r = data.schedule.week[d].find((x) => x.id === v); if (r) { ui.form = Object.assign({ kind: 's', day: d }, r); render(); } },
  delS: (v) => { const d = ui.pDay || 'mon'; if (!confirm('이 일정을 지울까요?')) return; data.schedule.week[d] = data.schedule.week[d].filter((x) => x.id !== v); save(); render(); },
  addH: () => { ui.form = { kind: 'h', day: ui.pDay || 'mon', id: null, title: '', subject: '', level: 2, minutes: 20, makeup: false }; render(); },
  editH: (v) => { const d = ui.pDay || 'mon'; const r = data.homework.week[d].find((x) => x.id === v); if (r) { ui.form = Object.assign({ kind: 'h', day: d }, r); render(); } },
  delH: (v) => { const d = ui.pDay || 'mon'; if (!confirm('이 숙제를 지울까요?')) return; data.homework.week[d] = data.homework.week[d].filter((x) => x.id !== v); save(); render(); },
  cancelForm: () => { ui.form = null; render(); },
  saveForm: () => {
    const f = ui.form; if (!f) return;
    if (f.kind === 's') {
      const type = field('f_type') || 'academy';
      const row = { id: f.id || 's' + uid(), start: field('f_start') || '15:00', end: field('f_end') || '16:00', type, place: type === 'home' ? '집' : (field('f_place') || '학원'), icon: field('f_icon'), memo: field('f_memo'), bring: field('f_bring') };
      if (toMin(row.end) <= toMin(row.start)) { toast('끝나는 시간이 시작보다 늦어야 해요'); return; }
      const list = data.schedule.week[f.day];
      data.schedule.week[f.day] = f.id ? list.map((x) => (x.id === f.id ? row : x)) : list.concat([row]);
    } else {
      const list = data.homework.week[f.day]; const old = list.find((x) => x.id === f.id);
      const row = { id: f.id || 'h' + uid(), title: field('f_title') || '새 숙제', subject: field('f_subject'), level: Number(field('f_level')) || 2, minutes: Number(field('f_minutes')) || 10, status: old ? old.status : 'todo', makeup: !!field('f_makeup'), weekendDone: old ? old.weekendDone : false };
      data.homework.week[f.day] = f.id ? list.map((x) => (x.id === f.id ? row : x)) : list.concat([row]);
    }
    save(); ui.form = null; render();
  },
  newWeek: () => {
    if (!confirm('새 주를 시작할까요? 모든 숙제가 다시 "할 일"이 돼요.')) return;
    const got = STAMP_DAYS.filter((k) => stamps()[k]).length;
    data.acorns.pastTotal += got;
    WEEK.forEach(([k]) => { data.homework.week[k] = data.homework.week[k].map((x) => Object.assign({}, x, { status: 'todo', weekendDone: false })); });
    data.homework.weekOf = mondayOf(new Date());
    save(); toast('새 주를 시작했어요. 도토리 ' + got + '개를 모았어요!');
  },
  export: () => download('daramjwi-data.json', exportText(), 'application/json'),
  paste: () => { const t = field('pasteBox'); if (t) importText(t); },
  setName: () => { data.settings.kidName = field('kidName').slice(0, 20); save(); toast('이름을 저장했어요'); },
  setPin: () => { const p = field('newPin'); if (!/^\d{4}$/.test(p)) { toast('숫자 4자리로 넣어 주세요'); return; } localStorage.setItem(PIN_KEY, p); toast('비밀번호를 바꿨어요'); }
};

document.addEventListener('click', (e) => {
  if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
  const card = e.target.closest('[data-card]');
  if (card) { ui.sel = card.dataset.card.split('|'); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.self && e.target !== el) return; // 창 안쪽을 누른 건 무시
  const fn = act[el.dataset.act]; if (fn) fn(el.dataset.v);
});

/* ---------- 꾹 눌러서 카드 끌기 (아이폰 터치) ---------- */
let press = null; let drag = null; let suppressClick = false;
document.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('[data-card]'); if (!card) return;
  press = { card, x: e.clientX, y: e.clientY, timer: setTimeout(() => startDrag(e.clientX, e.clientY), 320) };
});
function startDrag(x, y) {
  if (!press) return;
  const r = press.card.getBoundingClientRect();
  const ghost = press.card.cloneNode(true); ghost.classList.add('ghost');
  ghost.style.width = r.width + 'px'; ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px';
  document.body.appendChild(ghost); press.card.classList.add('lifted');
  drag = { card: press.card, ghost, dx: x - r.left, dy: y - r.top, over: null };
  if (navigator.vibrate) navigator.vibrate(15);
}
document.addEventListener('pointermove', (e) => {
  if (press && !drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; return; }
  if (!drag) return;
  drag.ghost.style.left = (e.clientX - drag.dx) + 'px'; drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
  const under = document.elementFromPoint(e.clientX, e.clientY); const col = under && under.closest('[data-col]');
  if (drag.over && drag.over !== col) drag.over.classList.remove('drop');
  if (col) col.classList.add('drop'); drag.over = col;
});
document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
function endDrag() {
  if (press) { clearTimeout(press.timer); press = null; }
  if (!drag) return;
  const d = drag; drag = null; d.ghost.remove(); d.card.classList.remove('lifted');
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 400);
  if (d.over) { d.over.classList.remove('drop'); const [day, id, w] = d.card.dataset.card.split('|'); const to = d.over.dataset.col; const cur = (data.homework.week[day] || []).find((x) => x.id === id); if (cur && cur.status !== to) move(day, id, to, w === 'w'); }
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-card]')) e.preventDefault(); });

/* ---------- 시작 ---------- */
render();
// 처음 열 때 기본 일정 파일(앱에 들어 있을 때만)을 불러옵니다.
if (!localStorage.getItem(STORE_KEY)) {
  fetch('default-data.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (d && !localStorage.getItem(STORE_KEY)) { data = normalize(d); save(); render(); }
  }).catch(() => {});
}
setInterval(() => { if (ui.tab === 'kid' && ui.kidTab === 'now' && !ui.sel && !ui.form && !ui.celebrate && !drag) render(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ui.tab === 'kid' && !ui.form) render(); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
