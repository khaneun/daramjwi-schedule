'use strict';
/* 다람쥐 스케줄 웹앱
   - 데이터는 이 휴대폰 안에 저장돼요. 부모 탭에서 "가족 연동"을 켜면 가족 코드 칸(Firebase)에도 저장돼서 가족 폰끼리 같이 봐요.
   - 일정/숙제는 부모 탭에서 고치거나, 설정에서 파일로 가져올 수 있어요. */

const KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const WEEK = [['mon', '월'], ['tue', '화'], ['wed', '수'], ['thu', '목'], ['fri', '금']];
const SWEEK = WEEK.concat([['sat', '토'], ['sun', '일']]); // 스케줄은 주말까지, 숙제는 평일만
const DAYNAME = { mon: '월', tue: '화', wed: '수', thu: '목', fri: '금', sat: '토', sun: '일', weekend: '주말' };
const TYPE = {
  school: { label: '학교', bg: '#E6EFFD', fg: '#1D4E9E' },
  academy: { label: '학원', bg: '#FDEEDC', fg: '#8F4508' },
  home: { label: '집', bg: '#E3F4EA', fg: '#1F6B40' },
  event: { label: '특별 일정', bg: '#FCE4EE', fg: '#8A1F4C' }
};
// 숙제 우선순위 (예전 '난이도' 값을 그대로 써요: 3 높음, 2 보통, 1 낮음). 보드에서는 높은 것이 위로 가요.
const LV = {
  1: { label: '낮음', bg: '#E3F4EA', fg: '#1F6B40' },
  2: { label: '보통', bg: '#FFF1C2', fg: '#6E5200' },
  3: { label: '높음', bg: '#FDE4E1', fg: '#A12A1C' }
};
const byPrio = (a, b) => (Number(b.level) || 2) - (Number(a.level) || 2);
const COLS = [['todo', '할 일', '#EDE6DC', '#5A4A3E'], ['done', '다 했어요', '#E3F4EA', '#1F6B40']];
const ST = { todo: '할 일', done: '다 했어요' }; // 예전 '잠깐 멈춤'은 '할 일'로 돌아가요
const MOVE_LABEL = { todo: '할 일로 옮기기', done: '다 했어요!' };
const CARD_COLORS = [
  { bg: '#DDF1FB', fg: '#0B5A7A' }, { bg: '#ECE6FA', fg: '#4B3A8C' }, { bg: '#FFE6DA', fg: '#8F3A12' },
  { bg: '#FFF3C4', fg: '#6E5200' }, { bg: '#FCE4EE', fg: '#8A1F4C' }
];
const HOME_GAP = 15;
// 요일마다: 일정 사이가 15분 이상 비면 '잠깐 집'으로 보여줄지 (기본 켜짐)
const homeGapOn = (k) => !(data.schedule.homeGap && data.schedule.homeGap[k] === false);
const STORE_KEY = 'daramjwi-data-v1';
const PIN_KEY = 'daramjwi-pin';
// 기본 비밀번호는 0000. 예전(기본 0903) 버전을 쓰던 기기는 그대로 0903을 유지해요.
const DEFAULT_PIN = '0000';
try { if (localStorage.getItem('daramjwi-data-v1') && !localStorage.getItem(PIN_KEY)) localStorage.setItem(PIN_KEY, '0903'); } catch (e) { /* 무시 */ }
const STAMP_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const isWE = (k) => k === 'sat' || k === 'sun';

/* 날씨 지역 (Open-Meteo, 키 없이 무료) */
const PLACES = {
  '서울': [37.566, 126.978], '서울 강남·서초': [37.497, 127.028], '서울 송파·강동': [37.514, 127.106], '서울 노원·도봉': [37.654, 127.056], '서울 마포·서대문': [37.556, 126.910], '서울 양천·강서': [37.528, 126.856],
  '성남 분당': [37.383, 127.119], '성남': [37.420, 127.127], '수원': [37.264, 127.029], '용인 수지': [37.322, 127.098], '고양 일산': [37.658, 126.770], '하남': [37.539, 127.215], '안양': [37.394, 126.957], '부천': [37.504, 126.766], '인천': [37.456, 126.705], '인천 송도': [37.392, 126.639], '김포': [37.615, 126.716], '남양주': [37.636, 127.216], '화성 동탄': [37.200, 127.073],
  '춘천': [37.881, 127.730], '원주': [37.342, 127.920], '강릉': [37.752, 128.876], '청주': [36.642, 127.489], '천안': [36.815, 127.114], '세종': [36.480, 127.289], '대전': [36.351, 127.385],
  '전주': [35.824, 127.148], '광주': [35.160, 126.851], '대구': [35.871, 128.601], '포항': [36.019, 129.343], '울산': [35.539, 129.311], '창원': [35.228, 128.681], '부산': [35.180, 129.075], '부산 해운대': [35.163, 129.164], '제주': [33.499, 126.531], '서귀포': [33.254, 126.560]
};
const WCODE = (c) => c === 0 ? ['☀️', '맑음'] : c <= 2 ? ['🌤️', '구름 조금'] : c === 3 ? ['☁️', '흐림'] : c <= 48 ? ['🌫️', '안개'] : c <= 57 ? ['🌦️', '이슬비'] : c <= 67 ? ['🌧️', '비'] : c <= 77 ? ['🌨️', '눈'] : c <= 82 ? ['🌦️', '소나기'] : c <= 86 ? ['🌨️', '눈'] : ['⛈️', '천둥번개'];
const WX_KEY = 'daramjwi-weather';
let wx = null; try { wx = JSON.parse(localStorage.getItem(WX_KEY)); } catch (e) { wx = null; }
let wxBusy = false;
async function loadWeather(force) {
  const place = (data && data.settings.place) || '서울'; const ll = PLACES[place] || PLACES['서울'];
  if (wxBusy || (!force && wx && wx.hp && wx.place === place && Date.now() - wx.at < 30 * 60000)) return;
  wxBusy = true;
  try {
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + ll[0] + '&longitude=' + ll[1] + '&current=temperature_2m,weather_code&hourly=precipitation_probability,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1';
    const r = await fetch(u); if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    wx = { place, at: Date.now(), t: Math.round(j.current.temperature_2m), code: j.current.weather_code, max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]), pop: j.daily.precipitation_probability_max[0], day: ymd(new Date()), hp: (j.hourly && j.hourly.precipitation_probability) || null, hr: (j.hourly && j.hourly.precipitation) || null };
    localStorage.setItem(WX_KEY, JSON.stringify(wx));
    if (ui.tab === 'kid' && ui.kidTab === 'now' && !ui.form && !ui.sel) render();
  } catch (e) { /* 인터넷이 없으면 지난 날씨를 그대로 보여줘요 */ } finally { wxBusy = false; }
}
// 우산: 지금부터 오늘 마지막 바깥 일정이 끝날 때까지, 비 올 확률 60% 이상이거나 비가 조금이라도(0.3mm+) 올 때만.
function needUmbrella() {
  if (!wx) return false;
  const now = new Date(); const rainNow = (wx.code >= 51 && wx.code <= 67) || (wx.code >= 80 && wx.code <= 82) || wx.code >= 95;
  if (!wx.hp || wx.day !== ymd(now)) return rainNow;
  const di = now.getDay(); const ds = ymd(now);
  const outs = (di === 0 || di === 6 ? [] : sortedItems(KEYS[di])).concat(timedOn(ds)).filter((i) => i.type !== 'home');
  const lastEnd = outs.reduce((m, i) => Math.max(m, toMin(i.end)), 0);
  const from = now.getHours(); const to = Math.min(23, Math.max(from, Math.ceil(lastEnd / 60)));
  if (lastEnd && toMin(String(from).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')) >= lastEnd) return rainNow;
  let maxP = 0; let mm = 0;
  for (let h = from; h <= to; h++) { maxP = Math.max(maxP, wx.hp[h] || 0); mm += (wx.hr && wx.hr[h]) || 0; }
  return rainNow || maxP >= 60 || mm >= 0.3;
}
function weatherHTML() {
  if (!wx || Date.now() - wx.at > 6 * 3600000) return '';
  const [ic, label] = WCODE(wx.code);
  return '<div class="wx"><div class="wx-main"><span class="wx-ic">' + ic + '</span><span class="jua wx-t">' + wx.t + '°</span></div>' +
    '<div class="wx-sub">' + label + ' · ' + wx.max + '° / ' + wx.min + '°</div>' +
    (needUmbrella() ? '<div class="wx-umb">☂️ 우산 챙겨요</div>' : '<div class="wx-sub">' + esc(wx.place) + '</div>') + '</div>';
}

/* ---------- 작은 도구들 ---------- */
const ampm = (t) => { const m = toMin(t); const h = Math.floor(m / 60); return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0'); };
const TYPE_EMOJI = { school: '🏫', academy: '📚', home: '🏠', event: '📅' };
const KIDMODE_KEY = 'daramjwi-kidmode';
const kidMode = () => localStorage.getItem(KIDMODE_KEY) === '1';
const dur = (m) => (m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toMin = (t) => { const p = String(t || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
// 아이 화면은 시계와 일정 모두 24시간제 (예: 14:30 ~ 16:00)
const short = (t) => { const m = toMin(t); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const span = (a, b, sep) => short(a) + (sep || ' ~ ') + short(b);
const clock24 = (d) => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
const clock = (d) => { const h = d.getHours(); const hh = h % 12 || 12; return (h < 12 ? '오전 ' : '오후 ') + hh + ':' + String(d.getMinutes()).padStart(2, '0'); };
const graphemes = (t) => { t = String(t || ''); try { return Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(t), (x) => x.segment); } catch (e) { return Array.from(t); } };
const oneIcon = (t) => graphemes(String(t || '').trim()).slice(0, 1).join(''); // 아이콘은 1개만
const PLACE_MAX = 15;
const uid = () => Math.random().toString(36).slice(2, 9);
const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mondayOf = (d) => { const m = new Date(d); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return ymd(m); };
const emptyWeek = () => ({ mon: [], tue: [], wed: [], thu: [], fri: [] });
const emptySWeek = () => Object.assign(emptyWeek(), { sat: [], sun: [] });

const ALARM_OPTS = [['', '없음'], ['0', '시작할 때'], ['5', '5분 전'], ['10', '10분 전'], ['15', '15분 전'], ['20', '20분 전'], ['30', '30분 전'], ['60', '1시간 전']];
const alarmVal = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.min(180, Math.round(Number(v))));
const alarmText = (v) => (v == null ? '' : '⏰ ' + (v === 0 ? '시작할 때' : v >= 60 && v % 60 === 0 ? (v / 60) + '시간 전' : v + '분 전'));
const alarmSel = (v) => '<label class="f">미리 알림<select id="f_alarm">' + ALARM_OPTS.map(([k, l]) => '<option value="' + k + '"' + (String(v == null ? '' : v) === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';
function emptyData() {
  return { schedule: { version: 1, week: emptySWeek(), homeGap: {} }, homework: { version: 1, weekOf: mondayOf(new Date()), week: emptySWeek() }, acorns: { pastTotal: 0, log: [], got: [] }, events: [], vocab: { title: '', words: [] }, settings: { kidName: '', place: '서울' } };
}
/* ---------- 영어 단어 (이번 주 단어 시험) ----------
   data.vocab = { title, words: [{ id, word, pos, meaning, example, exWord, syn: [], ant: [] }] }
   이 폰(가족 연동을 켜면 그 가족 코드 칸)에만 저장돼요. */
const POS = ['noun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'pronoun', 'interjection', 'phrase'];
const POS_KO = { '명사': 'noun', '동사': 'verb', '형용사': 'adjective', '부사': 'adverb', '전치사': 'preposition', '접속사': 'conjunction', '대명사': 'pronoun', '감탄사': 'interjection', '구': 'phrase', n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun', phr: 'phrase' };
const posEn = (p) => { p = String(p || '').trim(); const k = p.toLowerCase().replace(/\.$/, ''); return POS_KO[p] || POS_KO[k] || k.slice(0, 14); };
const VOCAB_MAX = 60;
const strList = (a, n) => (Array.isArray(a) ? a : String(a || '').split(/[,،、]/)).map((x) => String(x || '').trim()).filter(Boolean).slice(0, n || 6).map((x) => x.slice(0, 30));
function normWord(x) {
  if (!x || !String(x.word || '').trim()) return null;
  return { id: x.id || 'v' + uid(), word: String(x.word).trim().slice(0, 40), pos: posEn(x.pos), meaning: String(x.meaning || x.definition || '').trim().slice(0, 120), example: String(x.example || '').trim().slice(0, 240), exWord: String(x.exWord || '').trim().slice(0, 40), syn: strList(x.syn || x.synonyms), ant: strList(x.ant || x.antonyms) };
}
function normVocab(v) {
  v = v || {};
  return { title: String(v.title || '').slice(0, 30), words: (Array.isArray(v.words) ? v.words : []).map(normWord).filter(Boolean).slice(0, VOCAB_MAX) };
}
function normalize(d) {
  const out = emptyData(); const isD = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
  const sw = (d.schedule && d.schedule.week) || {};
  const hw = (d.homework && d.homework.week) || {};
  const hg = (d.schedule && d.schedule.homeGap) || {}; SWEEK.forEach(([k]) => { if (hg[k] === false) out.schedule.homeGap[k] = false; });
  SWEEK.forEach(([k]) => {
    out.schedule.week[k] = (sw[k] || []).map((x) => ({ id: x.id || 's' + uid(), start: x.start || '15:00', end: x.end || '16:00', place: x.place || '학원', type: TYPE[x.type] ? x.type : 'academy', icon: oneIcon(x.icon), memo: x.memo || '', bring: x.bring || '', alarm: alarmVal(x.alarm), notes: (Array.isArray(x.notes) ? x.notes : []).filter((n) => n && n.text && (!n.date || isD(n.date))).map((n) => ({ id: n.id || 'n' + uid(), date: n.date || '', text: String(n.text).slice(0, 120) })) }));
    out.schedule.week[k].forEach((it) => { // 예전 '준비물' 칸은 매주 메모로 옮겨요
      if (it.bring) { const t = '준비물: ' + it.bring; if (!it.notes.some((n) => n.text === t)) it.notes.push({ id: 'n' + uid(), date: '', text: t }); it.bring = ''; }
    });
    out.homework.week[k] = (hw[k] || []).map((x) => ({ id: x.id || 'h' + uid(), title: x.title || '숙제', subject: x.subject || '', level: [1, 2, 3].includes(Number(x.level)) ? Number(x.level) : 2, minutes: Number(x.minutes) || 10, status: ST[x.status] ? x.status : 'todo', makeup: !!x.makeup, weekendDone: !!x.weekendDone }));
  });
  if (d.homework && d.homework.weekOf) out.homework.weekOf = d.homework.weekOf;
  if (d.acorns && Number.isFinite(Number(d.acorns.pastTotal))) out.acorns.pastTotal = Number(d.acorns.pastTotal);
  if (d.acorns && Array.isArray(d.acorns.log)) out.acorns.log = d.acorns.log.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
  if (d.acorns && Array.isArray(d.acorns.got)) out.acorns.got = STAMP_DAYS.filter((k) => d.acorns.got.includes(k));
  if (Array.isArray(d.events)) out.events = d.events.filter((e) => e && (e.kind === 'range' ? isD(e.from) && isD(e.to) : isD(e.date))).map((e) => ({ id: e.id || 'e' + uid(), kind: e.kind === 'range' ? 'range' : 'time', title: String(e.title || '특별 일정').slice(0, 40), icon: oneIcon(e.icon), memo: e.memo || '', date: e.date || '', start: e.start || '10:00', end: e.end || '11:00', from: e.from || '', to: e.to || '', skip: e.skip !== false, alarm: alarmVal(e.alarm) }));
  if (d.settings && typeof d.settings.kidName === 'string') out.settings.kidName = d.settings.kidName.slice(0, 20);
  if (d.settings && PLACES[d.settings.place]) out.settings.place = d.settings.place;
  out.vocab = normVocab(d.vocab);
  return out;
}
// 저장된 내용을 못 읽으면 빈 내용으로 덮어쓰지 않도록: 원본을 따로 남기고, 가족 코드 칸에 올리지 않아요.
let loadFailed = false;
function load() {
  const raw = localStorage.getItem(STORE_KEY);
  try { const d = JSON.parse(raw); if (d && d.schedule && d.homework) return normalize(d); } catch (e) {
    if (raw) { loadFailed = true; try { localStorage.setItem(STORE_KEY + '-backup', raw); } catch (e2) { /* 무시 */ } }
  }
  return emptyData();
}
function save(fromRemote) {
  localStorage.setItem(STORE_KEY, JSON.stringify(data));
  if (!fromRemote) { localStorage.setItem(SYNC_AT_KEY, String(Date.now())); schedulePush(); }
  alarmSyncSoon(); watchSendSoon();
}

/* ---------- 가족 연동 (Firebase Realtime Database, REST) ----------
   families/<가족 코드> 아래에 { data, updatedAt } 를 저장해요. 코드를 아는 폰만 읽고 쓸 수 있어요(규칙: 16자 이상 코드). */
const SYNC_URL = 'https://squirrel-schedule-default-rtdb.asia-southeast1.firebasedatabase.app';
const SYNC_CODE_KEY = 'daramjwi-family';
const SYNC_AT_KEY = 'daramjwi-sync-at';
const sync = { status: '', last: 0, timer: null, busy: false };
const famCode = () => localStorage.getItem(SYNC_CODE_KEY) || '';
const localAt = () => Number(localStorage.getItem(SYNC_AT_KEY)) || 0;
const famURL = (c) => SYNC_URL + '/families/' + encodeURIComponent(c) + '.json';
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = new Uint32Array(16); crypto.getRandomValues(r); return Array.from(r, (x) => A[x % A.length]).join(''); }
const showCode = (c) => c.replace(/(.{4})(?=.)/g, '$1-');
function schedulePush() { if (!famCode()) return; clearTimeout(sync.timer); sync.timer = setTimeout(push, 700); }
async function push() {
  const c = famCode(); if (!c || loadFailed) return;
  try {
    const r = await fetch(famURL(c), { method: 'PUT', body: JSON.stringify({ data, updatedAt: localAt() }) });
    if (!r.ok) throw new Error(r.status);
    sync.status = 'ok'; sync.last = Date.now();
  } catch (e) { sync.status = 'off'; }
}
async function pull(force) {
  const c = famCode(); if (!c || sync.busy) return false;
  sync.busy = true;
  try {
    const r = await fetch(famURL(c), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const v = await r.json();
    sync.status = 'ok'; sync.last = Date.now();
    if (v && v.data && (force || Number(v.updatedAt) > localAt())) {
      data = normalize(v.data); loadFailed = false; save(true); localStorage.setItem(SYNC_AT_KEY, String(Number(v.updatedAt) || Date.now()));
      return true;
    }
    if (!v || Number(v.updatedAt) < localAt()) push();
    return false;
  } catch (e) { sync.status = 'off'; return false; } finally { sync.busy = false; }
}
const idle = () => !ui.form && !ui.memo && !ui.sel && !ui.celebrate && !drag && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
async function pullAndRender() { if (await pull()) { rollWeek(); if (idle()) render(); } }

let data = load();

/* 매주 월요일이 되면 자동으로 새 주 시작: 지난주 도토리를 모은 도토리에 더하고 숙제를 다시 "할 일"로 */
// 도장 날짜: 그 주의 그 요일
function stampDate(k) { const i = STAMP_DAYS.indexOf(k); const [y, m, dd] = data.homework.weekOf.split('-').map(Number); return ymd(new Date(y, m - 1, dd + i)); }
// 이번 달 도토리 수 = 지난주들에 받은 것 + 이번 주에 받은 것 (날짜가 이번 달인 것만)
function monthAcorns(date) {
  const ym = ymd(date).slice(0, 7);
  const st = stamps();
  return data.acorns.log.filter((x) => x.slice(0, 7) === ym).length + STAMP_DAYS.filter((k) => st[k] && stampDate(k).slice(0, 7) === ym).length;
}
function rollWeek() {
  const thisMon = mondayOf(new Date());
  const locked = lockStamps();
  if (!data.homework.weekOf || data.homework.weekOf >= thisMon) { if (locked) save(); return false; }
  const st = stamps(); const earned = STAMP_DAYS.filter((k) => st[k]);
  data.acorns.pastTotal += earned.length;
  const keepFrom = ymd(new Date(new Date().getFullYear() - 1, new Date().getMonth(), 1));
  data.acorns.log = data.acorns.log.concat(earned.map(stampDate)).filter((x) => x >= keepFrom);
  SWEEK.forEach(([k]) => { data.homework.week[k] = (data.homework.week[k] || []).map((x) => Object.assign({}, x, { status: 'todo', weekendDone: false })); });
  data.homework.weekOf = thisMon; data.acorns.got = [];
  save();
  return true;
}
const ui = { tab: 'kid', kidTab: 'now', hwDay: null, sel: null, pSeg: 'schedule', pDay: null, form: null, unlocked: false, colorIdx: Math.floor(Math.random() * CARD_COLORS.length), toast: '', celebrate: null, poke: null };

/* ---------- 계산 ---------- */
function sortedItems(k) { return (data.schedule.week[k] || []).slice().sort((a, b) => toMin(a.start) - toMin(b.start)); }
function makeupList() {
  const out = [];
  WEEK.forEach(([k]) => (data.homework.week[k] || []).forEach((x) => { if (x.makeup && (x.status !== 'done' || x.weekendDone)) out.push(Object.assign({}, x, { day: k, mk: true })); }));
  return out;
}
function hwList(day) { return (data.homework.week[day] || []).map((x) => Object.assign({}, x, { day })).sort(byPrio); }
// 숙제가 있고 다 한 날만 도토리. 숙제가 없는 날은 도토리 없음
function stampEarned(day) { const l = hwList(day); return l.length > 0 && l.every((x) => x.status === 'done'); }
// 그날 숙제를 다 한 순간 도토리를 확정(got). 나중에 부모가 숙제를 더 넣어도 없어지지 않고, 아이가 그날 숙제 체크를 풀 때만 빠져요
function stamps() { const g = data.acorns.got || []; const o = {}; STAMP_DAYS.forEach((d) => { o[d] = g.includes(d) || stampEarned(d); }); return o; }
function lockStamps() {
  const g = data.acorns.got || (data.acorns.got = []);
  const add = STAMP_DAYS.filter((k) => !g.includes(k) && stampEarned(k));
  if (!add.length) return false;
  data.acorns.got = STAMP_DAYS.filter((k) => g.includes(k) || add.includes(k));
  return true;
}

const md = (ds) => { const p = ds.split('-').map(Number); return p[1] + '/' + p[2]; };
function rangesOn(ds) { return data.events.filter((e) => e.kind === 'range' && e.from <= ds && ds <= e.to); }
function timedOn(ds) { return data.events.filter((e) => e.kind === 'time' && e.date === ds).map((e) => ({ id: e.id, start: e.start, end: e.end, type: 'event', place: e.title, icon: e.icon || '📅', memo: e.memo, bring: '' })); }
function nowStatus(date) {
  const di = date.getDay(); const key = KEYS[di]; const weekend = di === 0 || di === 6;
  const mins = date.getHours() * 60 + date.getMinutes();
  const ds = ymd(date); const ranges = rangesOn(ds); const off = ranges.find((r) => r.skip);
  const items = (off ? [] : sortedItems(key)).concat(timedOn(ds)).sort((a, b) => toMin(a.start) - toMin(b.start));
  const inNow = (i) => toMin(i.start) <= mins && mins < toMin(i.end);
  const cur = items.find((i) => i.type === 'event' && inNow(i)) || items.find(inNow);
  const nxt = items.find((i) => toMin(i.start) > mins);
  const nxtOut = items.find((i) => toMin(i.start) > mins && i.type !== 'home');
  const prev = items.slice().reverse().find((i) => toMin(i.end) <= mins);
  const gap = nxt ? toMin(nxt.start) - (prev ? toMin(prev.end) : -999) : 999;
  const after = (i) => { const n = items[items.indexOf(i) + 1]; return n ? '다음: ' + short(n.start) + ' ' + (n.type === 'home' ? '집' : n.place) : '오늘 일정은 여기까지!'; };
  let s;
  if (cur) {
    const st = toMin(cur.start); const en = toMin(cur.end); const home = cur.type === 'home';
    s = { type: cur.type, icon: cur.icon, label: home ? '지금은 집에서' : (data.settings.kidName ? data.settings.kidName + '가 있어야 할 곳' : '지금 있어야 할 곳'), place: home ? '집' : cur.place, time: span(cur.start, cur.end), memo: cur.memo, bring: cur.bring, pct: Math.round(((mins - st) / (en - st)) * 100), remain: '끝나기까지 ' + dur(en - mins), next: after(cur) };
  } else if (nxt && (gap < HOME_GAP || (!homeGapOn(key) && prev && prev.type !== 'home'))) {
    s = { type: nxt.type, icon: nxt.icon, label: '🎒 이동해요! 다음 장소로', moving: true, place: nxt.place, time: short(nxt.start) + ' 시작 · ' + dur(toMin(nxt.start) - mins) + ' 남았어요', bring: nxt.bring };
  } else {
    s = { type: 'home', icon: '🏠', label: weekend && !nxtOut && !prev ? '오늘은 쉬는 날' : '지금은 집으로', place: '집', time: nxtOut ? '다음 일정은 ' + short(nxtOut.start) + ' ' + nxtOut.place : (weekend ? '주말 숙제를 확인해요' : '오늘 일정 끝! 수고했어요') };
    if (off) s = { type: 'event', icon: off.icon || '🌴', label: '오늘은 특별한 날', place: off.title, time: md(off.from) + ' ~ ' + md(off.to) + (nxtOut ? ' · 다음 일정은 ' + short(nxtOut.start) + ' ' + nxtOut.place : ''), memo: off.memo };
  }
  s.ranges = ranges;
  s.tint = s.type === 'home' ? TYPE.home : s.type === 'event' ? TYPE.event : CARD_COLORS[ui.colorIdx];
  s.items = items.map((i) => { const on = i === cur; const past = toMin(i.end) <= mins; const C = i.type === 'home' ? TYPE.home : i.type === 'event' ? TYPE.event : CARD_COLORS[ui.colorIdx]; return { text: short(i.start) + '~' + short(i.end) + ' ' + (i.icon || TYPE_EMOJI[i.type] || '') + ' ' + (i.type === 'event' ? i.place : (i.memo || i.place)), on, past, C }; });
  s.key = key; s.weekend = weekend;
  return s;
}

/* ---------- 그림 ---------- */
function acornSVG(size, filled) {
  return '<img class="acorn-img' + (filled ? '' : ' off') + '" src="acorn.png" width="' + size + '" height="' + size + '" alt="" draggable="false">';
}
/* 다람쥐 기분: 숙제 진행에 따라 모습이 바뀌어요 */
const MOODS = {
  ready: { fx: '', lines: ['같이 시작해 볼까?', '오늘도 할 수 있어!', '도토리 모으러 가자!'] },
  pant: { fx: '💦', lines: ['조금만 더 힘내!', '잘하고 있어, 파이팅!', '하나씩 하면 금방이야!'] },
  hop: { fx: '✨', lines: ['거의 다 왔어! 힘내!', '조금만 더 하면 도토리!', '정말 잘하고 있어!'] },
  cheer: { fx: '🌟', lines: ['다 했다! 최고야!', '오늘 도토리 받았어!', '우와, 정말 잘했어!'] },
  rest: { fx: '💕', lines: ['오늘은 숙제가 없어요!', '푹 쉬자~', '같이 놀자!'] },
  party: { fx: '🎉', lines: ['축하해!'] }
};
const POKES = [['spin', '빙글빙글~'], ['jump', '깜짝이야!'], ['shake', '간지러워~'], ['jump', '도토리 줄래?'], ['spin', '헤헤!']];
function squirrelMood(now) {
  const day = KEYS[now.getDay()];
  const list = hwList(day); const total = list.length;
  const done = list.filter((x) => x.status === 'done').length;
  if (!total) return 'rest';
  if (stamps()[day]) return 'cheer';
  if (done / total >= 0.5) return 'hop';
  if (done > 0) return 'pant';
  return 'ready';
}
function squirrelSVG(size, mood, talk) {
  if (mood === true) mood = 'party'; if (!mood) mood = 'ready';
  const M = MOODS[mood] || MOODS.ready; const poke = ui.poke;
  const line = talk ? (poke ? poke[1] : M.lines[new Date().getMinutes() % M.lines.length]) : '';
  return '<div class="sq-wrap" data-act="poke" style="width:' + size + 'px;height:' + size + 'px">' +
    '<img class="squirrel sq-' + (poke ? poke[0] : mood) + '" src="squirrel.png" draggable="false" width="' + size + '" height="' + size + '" alt="다람쥐" style="object-fit:contain">' +
    (M.fx ? '<span class="sq-fx sq-fx-' + mood + '">' + M.fx + '</span>' : '') +
    (line ? '<span class="sq-talk">' + esc(line) + '</span>' : '') + '</div>';
}
const kidIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-6 7-6s7 2 7 6"/></svg>';
const lockIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const typeIcon = {
  school: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/></svg>',
  academy: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2"/><path d="M6 21h13"/><path d="M8 7h7"/></svg>',
  event: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  home: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>'
};

/* ---------- 오늘의 길 (이동 지도) ---------- */
function nowPic(s) {
  if (s.moving) return 'sq-walk.png';
  if (s.type === 'event' && s.ranges && s.ranges.some((r) => r.skip) && s.place === (s.ranges.find((r) => r.skip) || {}).title) return 'sq-beach.png';
  if (s.type === 'home') {
    const h = new Date().getHours();
    if (MEAL.test((s.memo || '') + ' ' + (s.icon || ''))) return 'sq-eat.png';
    if (s.weekend) return 'sq-happy.png';
    if (h >= 21 || h < 6) return 'sq-sleep.png';
    return 'sq-home.png';
  }
  const p = sqPic({ place: s.place, icon: s.icon, type: s.type }, false);
  return p === 'squirrel.png' ? 'sq-happy.png' : p;
}
function sqPic(stop, last) {
  if (stop.home) {
    if (!last) return stop.eat ? 'sq-eat.png' : 'sq-tv.png';
    const h = new Date().getHours(); return h >= 21 || h < 6 ? 'sq-sleep.png' : 'sq-cheer.png';
  }
  const t = (stop.place || '') + ' ' + (stop.icon || '');
  if (stop.type === 'school' || /^학교/.test(stop.place || '')) return 'sq-school.png';
  if (/클라이밍|climb|🧗/i.test(t)) return 'sq-climb.png';
  if (/수영|swim|🏊/i.test(t)) return 'sq-swim.png';
  if (/수학|해법|CMS|math|연산|📐/i.test(t)) return 'sq-math.png';
  if (/영어|어학원|english|reading|리딩|\bMI\b|🔤/i.test(t)) return 'sq-english.png';
  if (/독서|논술|한우리|책|도서관|📖|📚/i.test(t)) return 'sq-read.png';
  if (/미술|그림|drawing|art|🎨|🖍/i.test(t)) return 'sq-art.png';
  if (/피아노|piano|🎹/i.test(t)) return 'sq-piano.png';
  if (/놀이|체육|운동|태권도|축구|줄넘기|playground|🥋|⚽|🛝/i.test(t)) return 'sq-play.png';
  return 'squirrel.png';
}
const MEAL = /식사|저녁|점심|간식|밥|🍱|🍚|🍙|🥪/;
const todayNotes = (it, ds) => (it.notes || []).filter((n) => !n.date || n.date === ds).map((n) => n.text);
function dayStops(items, key) {
  const gapHome = homeGapOn(key);
  const WALK = 15; const out = [];
  const addHome = (arrive, leave, it) => { const eat = !!it && MEAL.test((it.memo || '') + ' ' + (it.icon || '')); const l = out[out.length - 1]; if (l && l.home) { l.leave = leave; l.eat = l.eat || eat; return; } out.push({ home: true, place: '집', icon: '🏠', arrive, leave, eat }); };
  const outs = items.filter((i) => i.type !== 'home');
  if (!outs.length) return [];
  addHome(-1, toMin(items[0].type === 'home' ? items[0].end : items[0].start) - (items[0].type === 'home' ? 0 : 20));
  items.forEach((it, idx) => {
    if (it.type === 'home') { if (idx > 0) addHome(toMin(it.start), toMin(it.end), it); return; }
    const prev = items[idx - 1];
    if (prev && prev.type !== 'home') { const g = toMin(it.start) - toMin(prev.end); if (g >= HOME_GAP && gapHome) { const w = Math.min(WALK, Math.floor(g / 3)); addHome(toMin(prev.end) + w, toMin(it.start) - w); } }
    out.push({ place: it.place, icon: it.icon || TYPE_EMOJI[it.type], type: it.type, arrive: toMin(it.start), leave: toMin(it.end), start: it.start, end: it.end, note: (it.type === 'event' ? [it.memo].filter(Boolean) : todayNotes(it, ymd(new Date()))).join(' · ') });
  });
  const lastIt = items[items.length - 1];
  if (lastIt.type === 'home') out[out.length - 1].leave = 9999; else addHome(toMin(lastIt.end) + WALK, 9999);
  out[out.length - 1].leave = 9999;
  return out;
}
function restHTML(pic, title, msg) {
  return '<section class="route rest"><div class="route-head"><span class="jua">오늘의 길</span><span>' + esc(title) + '</span></div>' +
    '<div class="rest-body"><img src="' + pic + '" alt="" class="rest-sq"><p class="jua">' + esc(msg) + '</p></div></section>';
}
// 메모 표시: 노란 말풍선 (누르면 다람쥐 말풍선이 열려요)
const noteMark = (cx, cy) => '<g transform="translate(' + cx + ' ' + cy + ')"><g class="note-bell"><path d="M-11 -9 h22 a4 4 0 0 1 4 4 v9 a4 4 0 0 1 -4 4 h-12 l-6 5 v-5 h-4 a4 4 0 0 1 -4 -4 v-9 a4 4 0 0 1 4 -4 z" fill="#FFD54A" stroke="#8A4B1F" stroke-width="2" stroke-linejoin="round"/><circle cx="-5" cy="-0.5" r="1.8" fill="#8A4B1F"/><circle cx="0" cy="-0.5" r="1.8" fill="#8A4B1F"/><circle cx="5" cy="-0.5" r="1.8" fill="#8A4B1F"/></g></g>';
function routeHTML(date) {
  const di = date.getDay(); const ds = ymd(date);
  const off = rangesOn(ds).find((r) => r.skip);
  if (off) return restHTML('sq-beach.png', '🌴 ' + (off.title || '쉬는 날'), '오늘은 평소 일정이 없어요. 푹 쉬어요!');
  const items = sortedItems(KEYS[di]).concat(timedOn(ds)).sort((a, b) => toMin(a.start) - toMin(b.start));
  if ((di === 0 || di === 6) && !items.length) return restHTML('sq-happy.png', '🎉 주말', '오늘은 학교도 학원도 없어요. 신나게 놀아요!');
  const stops = dayStops(items, KEYS[di]); if (stops.length < 2) return '';
  const mins = date.getHours() * 60 + date.getMinutes();
  // 한 줄에 4곳씩, 줄이 바뀌면 반대 방향으로 (ㄹ자 길)
  const PER = 4; const rows = Math.ceil(stops.length / PER);
  const W = 340; const GAP = 82; const X0 = 47; const ROWH = 146; const TOP = 76; const H = TOP + (Math.max(rows, 2) - 1) * ROWH + 78; // 높이를 늘 같게
  const P = stops.map((st, i) => { const r = Math.floor(i / PER); const c = i % PER; return [X0 + (r % 2 ? PER - 1 - c : c) * GAP, TOP + r * ROWH]; });
  const seg = (i) => {
    const [x1, y1] = P[i]; const [x2, y2] = P[i + 1];
    if (y1 === y2) { const b = i % 2 ? 10 : -10; const dx = (x2 - x1) / 3; return [x1, y1, x1 + dx, y1 + b, x2 - dx, y2 + b, x2, y2]; }
    const out = x1 > W / 2 ? 42 : -42; return [x1, y1, x1 + out, y1, x2 + out, y2, x2, y2];
  };
  const bez = (c, t) => { const u = 1 - t; const f = (a, b, cc, dd) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * dd; return [f(c[0], c[2], c[4], c[6]), f(c[1], c[3], c[5], c[7])]; };
  let path = 'M' + P[0][0] + ' ' + P[0][1];
  for (let i = 0; i < stops.length - 1; i++) { const c = seg(i); path += ' C' + c.slice(2).join(' '); }
  // 지금 다람쥐 위치
  let at = -1; let walk = null;
  for (let i = 0; i < stops.length; i++) {
    if (mins < stops[i].arrive) { const prev = stops[i - 1]; const t = Math.max(0.08, Math.min(0.92, (mins - prev.leave) / Math.max(1, stops[i].arrive - prev.leave))); walk = { i: i - 1, t }; break; }
    if (mins < stops[i].leave) { at = i; break; }
  }
  if (at < 0 && !walk) at = stops.length - 1;
  let h = '<section class="route"><div class="route-head"><span class="jua">오늘의 길</span><span>' + (walk ? '🎒 ' + esc(stops[walk.i + 1].place) + ' 가는 길' : at === stops.length - 1 && mins >= stops[at].arrive && at > 0 ? '🏠 집에 도착! 수고했어요' : at === 0 ? '🏠 집에서 출발 준비' : '📍 ' + esc(stops[at].place) + '에 있어요') + '</span></div>' +
    '<svg class="route-map" viewBox="0 0 ' + W + ' ' + H + '" width="100%" aria-label="오늘 이동 지도">';
  h += '<path d="' + path + '" fill="none" stroke="#E3CFA8" stroke-width="18" stroke-linecap="round"/>' +
    '<path d="' + path + '" fill="none" stroke="#F3E6C9" stroke-width="12" stroke-linecap="round"/>' +
    '<path d="' + path + '" fill="none" stroke="#B9946A" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round"/>';
  // 긴 이름은 두 줄로 (띄어쓰기에서, 없으면 가운데에서)
  const lines = (t) => { if (t.length <= 6) return [t]; const sp = t.indexOf(' '); if (sp > 0) return [t.slice(0, sp), t.slice(sp + 1)]; const m = Math.ceil(t.length / 2); return [t.slice(0, m), t.slice(m)]; };
  stops.forEach((st, i) => {
    const [x, y] = P[i]; const done = (walk && i <= walk.i) || (at >= 0 && i < at); const cur = i === at;
    const timeLabel = i === 0 ? '출발' : i === stops.length - 1 ? '도착' : st.home ? '잠깐 집' : span(st.start, st.end, '~');
    h += '<g class="stop' + (done ? ' done' : '') + (cur ? ' cur' : '') + (st.note ? ' has-note" data-act="stopTip" data-v="' + i : '') + '">'+ (st.note ? '<circle cx="' + x + '" cy="' + y + '" r="34" fill="transparent"/>' : '') + '<circle cx="' + x + '" cy="' + y + '" r="' + (st.home ? 19 : 23) + '" fill="#fff" stroke="' + (cur ? '#8A4B1F' : done ? '#C9B9A6' : '#D8C3A0') + '" stroke-width="' + (cur ? 3.5 : 2.5) + '"/>' +
      '<text x="' + x + '" y="' + (y + 7) + '" font-size="' + (st.home ? 18 : 22) + '" text-anchor="middle">' + esc(st.icon || '📍') + '</text>' +
      lines(st.place).map((ln, k) => '<text class="stop-name" x="' + x + '" y="' + (y + 40 + k * 15) + '" text-anchor="middle">' + esc(ln) + '</text>').join('') +
      '<text class="stop-time" x="' + x + '" y="' + (y + 55 + (lines(st.place).length - 1) * 15) + '" text-anchor="middle">' + esc(timeLabel) + '</text>' +
      (done ? '<text x="' + (x + 19) + '" y="' + (y - 13) + '" font-size="13" text-anchor="middle">✅</text>' : '') +
      (st.note ? noteMark(x - 20, y - 19) : '') + '</g>';
  });
  // 다람쥐
  if (walk) {
    const c = seg(walk.i); const [x, y] = bez(c, walk.t); const [x2] = bez(c, Math.min(1, walk.t + 0.05));
    const flip = x2 > x + 0.3; const S = 58;
    h += '<g transform="translate(' + x.toFixed(1) + ' ' + (y - S * 0.55).toFixed(1) + ')"><g class="sq-walking"><image href="sq-walk.png" x="' + (-S / 2) + '" y="' + (-S / 2) + '" width="' + S + '" height="' + S + '"' + (flip ? ' transform="scale(-1 1)"' : '') + '/></g></g>';
  } else {
    const [x, y] = P[at]; const S = 64; const last = at === stops.length - 1 && at > 0;
    h += '<g transform="translate(' + x + ' ' + (y - 52) + ')"><g class="sq-at"><image href="' + sqPic(stops[at], last) + '" x="' + (-S / 2) + '" y="' + (-S / 2) + '" width="' + S + '" height="' + S + '"/></g></g>';
  }
  if (ui.tip && stops[ui.tip] && stops[ui.tip].note) {
    const [x, y] = P[ui.tip]; const BW = 210; const bx = Math.max(2, Math.min(W - BW - 2, x - BW / 2)); const by = Math.max(0, y - 112);
    h += '<foreignObject x="' + bx + '" y="' + by + '" width="' + BW + '" height="96"><div xmlns="http://www.w3.org/1999/xhtml" class="tip"><img src="squirrel.png" alt=""><div><b>' + esc(stops[ui.tip].place) + '</b>' + esc(stops[ui.tip].note) + '</div></div></foreignObject>';
  }
  return h + '</svg></section>';
}

/* ---------- 아이 탭 ---------- */
function kidTabsHTML() {
  return '<div class="segs" style="padding-top:calc(12px + env(safe-area-inset-top))">' +
    '<button class="seg ' + (ui.kidTab === 'now' ? 'on' : '') + '" data-act="kidTab" data-v="now">지금 일정</button>' +
    '<button class="seg ' + (ui.kidTab === 'hw' ? 'on' : '') + '" data-act="kidTab" data-v="hw">' + (hasVocab() ? '숙제·도토리' : '숙제 · 도토리') + '</button>' +
    (hasVocab() ? '<button class="seg ' + (ui.kidTab === 'words' ? 'on' : '') + '" data-act="kidTab" data-v="words">English</button>' : '') + '</div>';
}
function hasAnySchedule() { return SWEEK.some(([k]) => (data.schedule.week[k] || []).length); }

function kidNowHTML() {
  const d = new Date(); const s = nowStatus(d); const T = s.tint;
  let h = '<header class="top" style="padding-top:12px;display:flex;align-items:flex-end;justify-content:space-between;gap:8px"><div data-secret="1"><div class="date jua">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일</div><div class="clock jua">' + clock24(d) + '</div></div>' + weatherHTML() + '</header>';
  if (!hasAnySchedule()) return h + '<div class="welcome">아직 일정이 없어요.<br>부모 탭에서 일정을 넣거나, 설정에서 일정 파일을 가져와 주세요.</div>';
  s.ranges.filter((r) => !(s.type === 'event' && r.title === s.place)).forEach((r) => { h += '<div class="ev-banner">' + esc(r.icon || '📅') + ' ' + esc(r.title) + ' <span>' + md(r.from) + ' ~ ' + md(r.to) + '</span></div>'; });
  h += '<section class="now" style="background:' + T.bg + ';color:' + T.fg + '">' +
    '<div class="now-head"><span' + (s.moving ? ' class="moving"' : '') + '>' + esc(s.label) + '</span><span class="pill">' + TYPE[s.type].label + '</span></div>' +
    '<div class="now-main"><div class="now-icon pic"><img src="' + nowPic(s) + '" alt=""></div><div style="min-width:0"><div class="now-place jua">' + esc(s.place) + '</div><div class="now-time">' + esc(s.time) + '</div></div></div>';
  // 집에서 할 일은 숙제 보드에 있으니 여기선 안 보여요. 특별 일정 메모와 준비물만.
  const box = [s.type === 'event' && s.memo ? '메모: ' + s.memo : '', s.bring ? '준비물: ' + s.bring : ''].filter(Boolean).join(' · ');
  if (box) h += '<div class="now-box">' + esc(box) + '</div>';
  if (s.pct != null) h += '<div class="bar"><div style="width:' + s.pct + '%;background:' + T.fg + '"></div></div><div class="small">' + esc(s.remain) + '</div>';
  if (s.next) h += '<div class="next">' + (s.next.startsWith('다음: ') ? '<span class="next-tag" style="background:' + T.fg + '">다음</span>' + esc(s.next.slice(4)) : esc(s.next)) + '</div>';
  return h + '</section>' + routeHTML(d);
}

const ACORNFOLD_KEY = 'daramjwi-acorn-folded';
function acornBoardHTML() {
  const st = stamps(); const now = new Date();
  const n = monthAcorns(now); const big = Math.floor(n / 5); const small = n % 5;
  if (localStorage.getItem(ACORNFOLD_KEY) === '1') return '<div class="acorn-spacer small"></div><button class="acorn-pill" data-act="acornFold" data-v="0" aria-label="도토리 펼치기">' + acornSVG(24, true) + (now.getMonth() + 1) + '월 <b class="num">' + n + '</b>개' + (big ? ' · 큰 도토리 <b class="num">' + big + '</b>' : '') + ' <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>';
  const mood = squirrelMood(now); const M = MOODS[mood] || MOODS.ready;
  const talk = ui.poke ? ui.poke[1] : M.lines[now.getMinutes() % M.lines.length];
  // 말풍선은 다람쥐 옆 한 줄로 (제목과 겹치지 않게)
  let h = '<div class="acorn-spacer"></div><section class="acorn-row floating"><button class="acorn-fold" data-act="acornFold" data-v="1" aria-label="도토리 접기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="acorn-sq">' + squirrelSVG(64, mood, false) + '</div><div class="acorn-info">' +
    '<div class="acorn-say">' + esc(talk) + '</div><div class="acorn-title jua">' + (now.getMonth() + 1) + '월 도토리 ' + n + '개</div><div class="acorn-line">';
  for (let i = 0; i < big; i++) h += '<span class="big-acorn">' + acornSVG(34, true) + '</span>';
  for (let i = 0; i < 5; i++) h += '<span class="small-acorn">' + acornSVG(22, i < small) + '</span>';
  h += '</div><div class="acorn-note">큰 도토리까지 <b class="num">' + (5 - small) + '</b>개 · 이번 주 <b class="num">' + STAMP_DAYS.filter((k) => st[k]).length + '</b>개</div></div></section>';
  return h;
}

function kidHwHTML() {
  const d = new Date(); const todayKey = KEYS[d.getDay()];
  const hwDay = STAMP_DAYS.includes(ui.hwDay) ? ui.hwDay : todayKey;
  const list = hwList(hwDay); const st = stamps();
  let h = '';
  const left = list.filter((x) => x.status !== 'done');
  const summary = list.length === 0 ? '숙제가 없어요' : left.length ? '남은 숙제 ' + left.length + '개 · 약 ' + left.reduce((a, x) => a + (Number(x.minutes) || 0), 0) + '분' : '다 했어요! 도토리 받았어요';
  h += '<section class="hw"><div class="hw-head"><h2 class="jua">숙제 보드</h2><span class="muted" style="font-size:14px;font-weight:500">' + summary + '</span></div><div class="days">';
  STAMP_DAYS.forEach((k) => {
    const on = k === hwDay; const today = k === todayKey;
    const n = hwList(k).filter((x) => x.status !== 'done').length;
    h += '<button class="day' + (on ? ' on' : '') + (today ? ' today' : '') + '" data-act="hwDay" data-v="' + k + '"><b>' + DAYNAME[k] + '</b><span class="st-tag ' + (st[k] ? 'st-done' : n ? 'st-left' : 'st-none') + '">' + (st[k] ? '도토리!' : n ? n + '개 남음' : '숙제 없음') + '</span></button>';
  });
  h += '</div><div class="board" style="grid-template-columns:' + 'minmax(0,1fr) minmax(0,1fr)' + '">';
  COLS.forEach(([k, label, bg, fg]) => {
    const cards = list.filter((x) => x.status === k); const slim = false;
    h += '<div class="col' + (slim ? ' slim' : '') + '" data-col="' + k + '" style="background:' + bg + '"><div class="col-head" style="color:' + fg + '"><span>' + label + '</span><span>' + (slim ? '' : cards.length) + '</span></div>';
    cards.forEach((x) => {
      const L = LV[x.level] || LV[2]; const hgt = Math.round(52 + Math.min(x.minutes, 60) * 0.9);
      h += '<button class="card ' + (k === 'done' ? 'done' : '') + '" data-card="' + x.day + '|' + x.id + '|' + (x.mk ? 'w' : '') + '" style="min-height:' + hgt + 'px">' +
        '<span class="sub">' + (x.mk ? '보충 · ' + DAYNAME[x.day] + '요일 · ' : '') + esc(x.subject) + '</span><span class="title">' + esc(x.title) + '</span>' +
        '<span class="meta"><span class="lv" style="background:' + L.bg + ';color:' + L.fg + '">' + L.label + '</span><span>' + x.minutes + '분</span></span></button>';
    });
    if (!cards.length && !slim) h += '<div class="empty muted">비어 있어요</div>';
    h += '</div>';
  });
  h += '</div>';
  return h + '<p class="hint muted">카드를 누르거나 꾹 눌러서 끌어 옮겨요</p></section>' + acornBoardHTML();
}

/* ---------- 부모 탭 ---------- */
function gateHTML() {
  return '<div class="gate">' + lockIcon.replace('width="20" height="20"', 'width="40" height="40"') +
    '<h1 class="jua" style="margin:0;font-size:30px">부모 탭</h1><p class="muted" style="margin:0">부모님 비밀번호 4자리를 넣어 주세요</p>' +
    '<input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="비밀번호">' +
    '<button class="btn primary" style="width:200px" data-act="unlock">열기</button>' + (kidMode() ? '<button class="btn ghostbtn" style="width:200px" data-act="toKid">아이 화면으로</button>' : '') + '</div>';
}
/* ---------- 나가기 미리 알림 ----------
   일정마다 "몇 분 전"을 정해 두면, 알림을 켠 폰(아이폰 앱)에서 울려요. 앞으로 7일 치를 미리 맞춰 두고, 일정이 바뀌거나 앱을 열 때 다시 맞춰요. */
const ALARM_ON_KEY = 'daramjwi-alarm-on';
const ALARM_SIG_KEY = 'daramjwi-alarm-sig';
const alarmOn = () => localStorage.getItem(ALARM_ON_KEY) === '1';
const nativeAlarm = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.nativePromise);
const alarmState = { mode: '', auth: '', count: 0, busy: false, error: '', done: false };
function upcomingAlarms(from, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const di = d.getDay(); const ds = ymd(d); const weekend = di === 0 || di === 6;
    const off = rangesOn(ds).some((r) => r.skip);
    const items = (off ? [] : sortedItems(KEYS[di]).map((x) => ({ id: x.id, start: x.start, place: x.type === 'home' ? '집' : x.place, alarm: x.alarm })))
      .concat(data.events.filter((e) => e.kind === 'time' && e.date === ds).map((e) => ({ id: e.id, start: e.start, place: e.title, alarm: e.alarm })));
    items.forEach((x) => {
      if (x.alarm == null) return;
      const m = toMin(x.start) - x.alarm;
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m);
      if (at <= from) return;
      out.push({ id: x.id + '-' + ds, at: at.getTime(), title: x.alarm === 0 ? x.place + ' 시간이에요!' : x.place + ' ' + alarmText(x.alarm).slice(2) + '! 나갈 준비해요' });
    });
  }
  return out.sort((a, b) => a.at - b.at);
}
let alarmTimer = null;
function alarmSyncSoon() { clearTimeout(alarmTimer); alarmTimer = setTimeout(() => alarmSync(false), 1500); }
async function alarmSync(force, extra) {
  if (!nativeAlarm() || alarmState.busy) return;
  const items = (alarmOn() ? upcomingAlarms(new Date(), 7) : []).concat(extra || []);
  const sig = JSON.stringify(items.map((x) => [x.at, x.title]));
  if (!force && sig === localStorage.getItem(ALARM_SIG_KEY)) return;
  alarmState.busy = true;
  try {
    const r = await window.Capacitor.nativePromise('LeaveAlarm', 'sync', { items });
    Object.assign(alarmState, { mode: r.mode, auth: r.auth, count: r.count || 0, error: r.error || '', done: true });
    localStorage.setItem(ALARM_SIG_KEY, r.auth === 'denied' || r.error || (extra && extra.length) ? '' : sig);
  } catch (e) { Object.assign(alarmState, { auth: 'error', error: String((e && e.message) || e), done: true }); }
  alarmState.busy = false;
  if (ui.tab === 'parent' && ui.pSeg === 'settings' && !ui.form) render();
}
/* ---------- 애플워치 ----------
   이 아이폰과 연결된 워치에 일정과 가족 코드를 보내요 (ios/App/App/WatchLink.swift). 워치 화면 규칙은 ios/App/WatchShared/Schedule.swift */
function watchSendSoon() { clearTimeout(watchSendSoon.t); watchSendSoon.t = setTimeout(watchSend, 1500); }
function watchSend() {
  if (!nativeAlarm() || loadFailed) return;
  const json = JSON.stringify({ schedule: data.schedule, events: data.events, settings: { kidName: data.settings.kidName } });
  const sig = famCode() + json; if (sig === watchSend.sig) return;
  watchSend.sig = sig;
  window.Capacitor.nativePromise('WatchLink', 'send', { code: famCode(), data: json, updatedAt: localAt() }).catch(() => { watchSend.sig = ''; });
}
function alarmBoxHTML() {
  const on = alarmOn(); const next = upcomingAlarms(new Date(), 7);
  let st;
  if (!nativeAlarm()) st = '알림은 아이폰 앱에서만 울려요.';
  else if (!on) st = '이 폰에서는 알림이 꺼져 있어요.';
  else if (alarmState.auth === 'denied') st = '알림 권한이 꺼져 있어요. 아이폰 설정 > 다람쥐 스케줄에서 알람과 알림을 허용해 주세요.';
  else if (alarmState.auth === 'error') st = '알림을 맞추지 못했어요. (' + alarmState.error + ')';
  else if (!next.length) st = '앞으로 7일 동안 미리 알림이 있는 일정이 없어요. 스케줄에서 일정을 눌러 "미리 알림"을 골라 주세요.';
  else { const n = next[0]; const d = new Date(n.at); st = '다음 알림: ' + (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ') ' + clock(d) + ' · ' + n.title + (alarmState.done ? ' · 이 폰에 맞춘 ' + (alarmState.mode === 'alarm' ? '알람' : '알림') + ' ' + alarmState.count + '개' : ''); }
  if (alarmState.error && alarmState.auth !== 'error') st += ' (참고: ' + alarmState.error + ')';
  return '<div class="box"><h3>나가기 미리 알림</h3><p>스케줄의 일정마다 "미리 알림"을 정하면, 알림을 켠 폰에서 그 시간에 울려요. 아이 폰에서 켜 두세요. iOS 26 이상은 무음 모드에서도 울리는 알람으로, 그보다 낮으면 일반 알림으로 와요.</p>' +
    '<label class="check"><input id="alarmChk" type="checkbox"' + (on ? ' checked' : '') + '>이 폰에서 알림 울리기</label><p class="muted" style="font-size:14px;margin:6px 0 0">' + esc(st) + '</p>' +
    (nativeAlarm() && on ? '<button class="btn" style="margin-top:8px" data-act="alarmTest">1분 뒤에 시험 알림 울리기</button>' : '') + '</div>';
}

const hasVocab = () => !!(data.vocab && data.vocab.words.length);
// 붙여넣기: JSON({ title, words }) 또는 한 줄에 하나씩 "단어 | 품사 | 뜻 | 예문 | 유의어, … | 반의어, …"
function parseVocab(text) {
  text = String(text || '').trim(); if (!text) return null;
  try {
    const o = JSON.parse(text); const v = o.vocab || o;
    if (Array.isArray(v)) return normVocab({ words: v });
    if (v && Array.isArray(v.words)) return normVocab(v);
  } catch (e) { /* 줄 모양으로 */ }
  const words = text.split(/\n+/).map((l) => l.split('|').map((s) => s.trim())).filter((p) => p[0] && p.length >= 2)
    .map((p) => normWord({ word: p[0], pos: p[1], meaning: p[2], example: p[3], syn: p[4], ant: p[5] })).filter(Boolean);
  return words.length ? normVocab({ words }) : null;
}
// 예문에서 그 단어(바뀐 모양 포함)를 찾아요: [시작, 끝]
function findInEx(w) {
  const ex = w.example; if (!ex) return null;
  const base = w.word.toLowerCase(); const cands = [w.exWord, w.word];
  if (base.length > 3) cands.push(w.word.slice(0, -1)); if (base.length > 5) cands.push(w.word.slice(0, -2));
  for (const c of cands) {
    if (!c) continue;
    const re = new RegExp('\\b' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (c === w.exWord ? '' : "[a-zA-Z']*") + '\\b', 'i');
    const m = re.exec(ex); if (m) return [m.index, m.index + m[0].length];
  }
  return null;
}
function exHTML(w, blank) {
  const r = findInEx(w); if (!r) return esc(w.example);
  return esc(w.example.slice(0, r[0])) + (blank ? '<span class="v-blank">' + '&nbsp;'.repeat(8) + '</span>' : '<b class="v-hl">' + esc(w.example.slice(r[0], r[1])) + '</b>') + esc(w.example.slice(r[1]));
}
const canSpeak = () => nativeAlarm() || (typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined');
function speak(text) {
  if (!canSpeak() || !text) return;
  if (nativeAlarm()) { window.Capacitor.nativePromise('Speak', 'say', { text }).catch(() => {}); return; } // 아이폰 앱: 무음 모드에서도 들리게 아이폰 음성으로
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.85; const v = speechSynthesis.getVoices().find((x) => /^en[-_]US/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch (e) { /* 무시 */ }
}
const spkBtn = (text, label) => (canSpeak() ? '<button class="v-spk" data-act="vSpeak" data-v="' + esc(text) + '" aria-label="' + (label || '발음 듣기') + '">🔊</button>' : '');
const chips = (arr, cls) => arr.map((s) => '<span class="v-chip ' + cls + '">' + esc(s) + '</span>').join('');
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function vocabUI() { if (!ui.vocab) ui.vocab = { mode: 'card', i: 0, flip: false, quiz: null }; const n = data.vocab.words.length; if (ui.vocab.i >= n) ui.vocab.i = Math.max(0, n - 1); return ui.vocab; }
function kidWordsHTML() {
  const V = vocabUI(); const W = data.vocab.words;
  if (!W.length) return '<section class="vocab"><p class="muted" style="text-align:center;padding:30px 10px">No words yet.</p></section>';
  let h = '<section class="vocab"><div class="v-head"><h2 class="jua">' + esc(data.vocab.title || 'This Week\'s Words') + '</h2><span class="muted" style="font-size:14px;font-weight:500">' + W.length + ' words</span></div>' +
    '<div class="v-modes"><button class="seg ' + (V.mode === 'card' ? 'on' : '') + '" data-act="vMode" data-v="card">Word Cards</button><button class="seg ' + (V.mode === 'quiz' ? 'on' : '') + '" data-act="vMode" data-v="quiz">Quiz</button></div>';
  if (V.mode === 'quiz') return h + quizHTML() + '</section>';
  const w = W[V.i];
  h += '<div class="v-card"><div class="v-top"><span class="v-word">' + esc(w.word) + '</span>' + spkBtn(w.word) + '</div>' + (w.pos ? '<span class="tag v-pos">' + esc(w.pos) + '</span>' : '') +
    '<div class="v-line"></div><div class="v-mean">' + esc(w.meaning || '—') + '</div>';
  if (w.example) h += '<div class="v-ex"><div>' + exHTML(w) + '</div>' + spkBtn(w.example, 'Listen to the sentence') + '</div>';
  if (w.syn.length || w.ant.length) h += '<div class="v-rels">' + (w.syn.length ? '<div class="v-rel"><b>Synonyms</b>' + chips(w.syn, 'syn') + '</div>' : '') + (w.ant.length ? '<div class="v-rel"><b>Antonyms</b>' + chips(w.ant, 'ant') + '</div>' : '') + '</div>';
  h += '</div><div class="v-nav"><button class="v-arrow" data-act="vGo" data-v="-1" aria-label="Back"' + (V.i ? '' : ' disabled') + '>‹</button><span>' + (V.i + 1) + ' / ' + W.length + '</span><button class="v-arrow" data-act="vGo" data-v="1" aria-label="Next"' + (V.i < W.length - 1 ? '' : ' disabled') + '>›</button></div>';
  return h + '</section>';
}
function makeQuiz(onlyIdx) {
  const W = data.vocab.words; const pool = onlyIdx && onlyIdx.length ? onlyIdx : W.map((_, i) => i);
  const qs = shuffle(pool).slice(0, 10).map((i) => {
    const types = ['mean', 'word']; if (findInEx(W[i])) types.push('blank', 'blank');
    const type = W.length < 2 ? 'mean' : types[Math.floor(Math.random() * types.length)];
    const others = shuffle(W.map((_, j) => j).filter((j) => j !== i && (type === 'mean' ? W[j].meaning && W[j].meaning !== W[i].meaning : W[j].word.toLowerCase() !== W[i].word.toLowerCase()))).slice(0, 3);
    return { type, i, opts: shuffle(others.concat([i])), picked: null };
  });
  return { qs, n: 0, score: 0, wrong: [] };
}
function quizHTML() {
  const V = ui.vocab; const W = data.vocab.words;
  if (W.length < 2) return '<p class="muted" style="text-align:center">Add at least 2 words to play the quiz.</p>';
  if (!V.quiz) V.quiz = makeQuiz();
  const Q = V.quiz;
  if (Q.n >= Q.qs.length) {
    const all = Q.score === Q.qs.length;
    let h = '<div class="v-result">' + squirrelSVG(110, all ? true : Q.score / Q.qs.length >= 0.6 ? 'hop' : 'pant', false) + '<div class="jua" style="font-size:30px">' + 'You got ' + Q.score + ' out of ' + Q.qs.length + '!</div><p class="muted" style="margin:0;font-size:17px">' + (all ? 'Perfect! You are amazing!' : Q.score / Q.qs.length >= 0.6 ? 'Great job! Try the missed words again?' : 'Keep practicing. You can do it!') + '</p>';
    if (Q.wrong.length) h += '<div class="v-wrong">' + Q.wrong.map((i) => '<div><b>' + esc(W[i] ? W[i].word : '') + '</b> ' + esc(W[i] ? W[i].meaning : '') + '</div>').join('') + '</div>';
    h += '<div class="row2" style="width:100%">' + (Q.wrong.length ? '<button class="btn" data-act="vQuizAgain" data-v="wrong">Try Missed Words</button>' : '') + '<button class="btn primary" data-act="vQuizAgain" data-v="all">New Quiz</button></div></div>';
    return h;
  }
  const q = Q.qs[Q.n]; const w = W[q.i]; if (!w) { V.quiz = null; return quizHTML(); }
  let h = '<div class="v-qhead"><span>' + (Q.n + 1) + ' / ' + Q.qs.length + '</span><span>Score ' + Q.score + '</span></div><div class="v-q">';
  if (q.type === 'mean') h += '<div class="v-qlabel">What does this word mean?</div><div class="v-top"><span class="v-word">' + esc(w.word) + '</span>' + spkBtn(w.word) + '</div>';
  else if (q.type === 'word') h += '<div class="v-qlabel">Which word matches this meaning?</div><div class="v-mean">' + esc(w.meaning) + (w.pos ? ' <span class="tag v-pos">' + esc(w.pos) + '</span>' : '') + '</div>';
  else h += '<div class="v-qlabel">Fill in the blank!</div><div class="v-ex q"><div>' + exHTML(w, q.picked == null) + '</div></div>';
  h += '</div><div class="v-opts' + (q.type === 'mean' ? ' one' : '') + '">';
  q.opts.forEach((j) => {
    const label = q.type === 'mean' ? W[j].meaning : W[j].word;
    const cls = q.picked == null ? '' : j === q.i ? ' right' : j === q.picked ? ' wrong' : ' dim';
    h += '<button class="v-opt' + (q.type === 'mean' ? '' : ' en') + cls + '" data-act="vPick" data-v="' + j + '"' + (q.picked != null ? ' disabled' : '') + '>' + esc(label) + '</button>';
  });
  h += '</div>';
  if (q.picked != null) h += '<div class="v-fb ' + (q.picked === q.i ? 'ok' : 'no') + '">' + (q.picked === q.i ? 'Correct! 🎉' : 'Oops! The answer is <b>' + esc(q.type === 'mean' ? w.meaning : w.word) + '</b>') + '</div><button class="btn primary" style="width:100%" data-act="vNext">' + (Q.n + 1 < Q.qs.length ? 'Next Question' : 'See My Score') + '</button>';
  return h;
}
function parentWordsHTML() {
  const W = data.vocab.words;
  let h = '<div class="box"><h3>단어 시험 제목</h3><div class="row2"><input id="vTitle" type="text" maxlength="30" value="' + esc(data.vocab.title) + '" placeholder="예: Week 3 Word Test" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px"><button class="btn" data-act="vSetTitle">저장</button></div></div>';
  if (!W.length) h += '<p class="muted" style="margin:4px 0;font-size:15px">이번 주 단어를 넣으면 아이 탭에 "영어 단어"가 생겨요. 아이 화면은 모두 영어로 나오고, 단어 카드와 퀴즈로 연습해요.</p>';
  W.forEach((w) => {
    h += '<div class="item"><div class="body"><div class="name">' + esc(w.word) + (w.pos ? ' <span class="tag v-pos">' + esc(w.pos) + '</span>' : '') + '</div><div class="desc">' + esc([w.meaning, w.example ? '예문 있음' : '', w.syn.length ? '유의어 ' + w.syn.length : '', w.ant.length ? '반의어 ' + w.ant.length : ''].filter(Boolean).join(' · ')) + '</div></div>' +
      '<button class="mini" data-act="editV" data-v="' + w.id + '">수정</button><button class="mini del" data-act="delV" data-v="' + w.id + '">삭제</button></div>';
  });
  h += '<button class="btn dashed" data-act="addV">+ 단어 추가</button>';
  h += '<div class="box"><h3>한 번에 넣기</h3><p>단어 파일(.json 또는 .txt)을 가져오거나 내용을 붙여넣어요. 한 줄에 하나씩 "단어 | 품사 | 뜻(영어) | 예문 | 유의어, … | 반의어, …" 모양도 돼요.</p>' +
    '<label class="btn" style="display:flex;align-items:center;justify-content:center">단어 파일 가져오기<input id="vocabFile" type="file" accept=".json,.txt,application/json,text/plain" style="display:none"></label>' +
    '<textarea id="vocabPaste" placeholder="brave | adjective | not afraid | The brave boy saved the cat. | bold | afraid">' + esc(ui.vPasteText || '') + '</textarea>' +
    '<div class="row2"><button class="btn" data-act="vPaste" data-v="add">지금 단어에 더하기</button><button class="btn primary" data-act="vPaste" data-v="replace">새 단어로 바꾸기</button></div></div>';
  if (W.length) h += '<button class="textdel" data-act="vClear">단어 모두 지우기</button>';
  return h;
}
function vocabFormHTML(f) {
  return '<label class="f">영어 단어<input id="f_word" type="text" maxlength="40" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(f.word) + '" placeholder="예: brave"></label>' +
    '<div class="row2"><label class="f" style="flex:0 0 130px">품사<select id="f_pos"><option value="">-</option>' + POS.map((p) => '<option' + (f.pos === p ? ' selected' : '') + '>' + p + '</option>').join('') + (f.pos && !POS.includes(f.pos) ? '<option selected>' + esc(f.pos) + '</option>' : '') + '</select></label>' +
    '<label class="f">뜻 (영어로)<input id="f_meaning" type="text" maxlength="120" autocapitalize="off" value="' + esc(f.meaning) + '" placeholder="예: not afraid of danger"></label></div>' +
    '<label class="f">예문<textarea id="f_example" maxlength="240" placeholder="예: The brave boy saved the cat.">' + esc(f.example) + '</textarea></label>' +
    '<label class="f">비슷한 말 (쉼표로 나눠요)<input id="f_syn" type="text" autocapitalize="off" value="' + esc(f.syn.join(', ')) + '" placeholder="예: bold, fearless"></label>' +
    '<label class="f">반대말 (쉼표로 나눠요)<input id="f_ant" type="text" autocapitalize="off" value="' + esc(f.ant.join(', ')) + '" placeholder="예: afraid"></label>';
}

const hwPDay = () => ui.pDay || 'mon';
function parentHTML() {
  if (!ui.unlocked) return gateHTML();
  const seg = ui.pSeg; const pDay = seg === 'homework' ? hwPDay() : (ui.pDay || 'mon');
  let h = '<header class="p-top" style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px"><div><div class="muted" style="font-size:14px;font-weight:500">부모님만 쓰는 곳이에요</div><h1 class="jua">부모 탭</h1></div>' + (kidMode() ? '<button class="btn" style="height:40px;padding:0 14px;font-size:16px" data-act="toKid">아이 화면으로</button>' : '') + '</header><div class="segs">';
  [['schedule', '스케줄'], ['homework', '숙제'], ['events', '추가 일정'], ['words', '단어']].concat(mi.allowed ? [['mi', 'MI어학원']] : [], [['settings', '설정']]).forEach(([k, l]) => { h += '<button class="seg ' + (seg === k ? 'on' : '') + '" data-act="pSeg" data-v="' + k + '">' + l + '</button>'; });
  h += '</div>';
  if (seg === 'schedule' || seg === 'homework') {
    h += '<div class="pdays">';
    SWEEK.forEach(([k, l]) => { h += '<button class="pday ' + (pDay === k ? 'on' : '') + '" data-act="pDay" data-v="' + k + '">' + l + '</button>'; });
    h += '</div>';
  }
  h += '<div class="list">';
  if (seg === 'schedule') {
    sortedItems(pDay).forEach((r) => {
      const T = TYPE[r.type];
      h += '<div class="item"><div class="t"><span>' + ampm(r.start) + '</span><span class="muted" style="font-weight:500">~ ' + ampm(r.end) + '</span></div><div class="body"><div class="name">' + esc(r.icon || TYPE_EMOJI[r.type] || '') + ' ' + esc(r.place) + ' <span class="tag" style="background:' + T.bg + ';color:' + T.fg + '">' + T.label + '</span></div><div class="desc">' + esc([r.memo, alarmText(r.alarm)].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button class="mini memo-btn' + ((r.notes || []).length ? ' has-memo' : '') + '" data-act="memoS" data-v="' + r.id + '">메모' + ((r.notes || []).length ? '<span class="memo-badge">' + r.notes.length + '</span>' : '') + '</button><button class="mini" data-act="editS" data-v="' + r.id + '">수정</button><button class="mini del" data-act="delS" data-v="' + r.id + '">삭제</button></div>';
    });
    h += '<button class="btn dashed" data-act="addS">+ 일정 추가</button><label class="check" style="margin-top:6px"><input id="homeGapChk" type="checkbox"' + (homeGapOn(pDay) ? ' checked' : '') + '><span>' + DAYNAME[pDay] + '요일: 일정 사이가 15분 이상 비면 "잠깐 집"으로 보여주기<span class="muted" style="display:block;font-size:13px;font-weight:500">끄면 그날은 일정 사이가 길어도 "이동해요"로 보여요.</span></span></label>';
  } else if (seg === 'events') {
    const today = ymd(new Date());
    const evs = data.events.slice().sort((a, b) => ((a.kind === 'range' ? a.from : a.date) + a.start).localeCompare((b.kind === 'range' ? b.from : b.date) + b.start));
    if (!evs.length) h += '<p class="muted" style="margin:4px 0;font-size:15px">휴가, 병원, 체험학습처럼 평소와 다른 일정을 넣어 두면, 그날 아이 화면에 보여요.</p>';
    evs.forEach((e) => {
      const past = (e.kind === 'range' ? e.to : e.date) < today;
      const when = e.kind === 'range' ? md(e.from) + ' ~ ' + md(e.to) : md(e.date) + ' ' + ampm(e.start) + ' ~ ' + ampm(e.end);
      h += '<div class="item"' + (past ? ' style="opacity:.5"' : '') + '><div class="body"><div class="name">' + esc(e.icon || '📅') + ' ' + esc(e.title) + ' <span class="tag" style="background:' + TYPE.event.bg + ';color:' + TYPE.event.fg + '">' + (e.kind === 'range' ? '기간' : '시간') + '</span></div><div class="desc">' + esc([when, e.kind === 'range' && e.skip ? '평소 일정 쉬어요' : '', e.memo, e.kind === 'range' ? '' : alarmText(e.alarm)].filter(Boolean).join(' · ')) + '</div></div>' +
        '<button class="mini" data-act="editE" data-v="' + e.id + '">수정</button><button class="mini del" data-act="delE" data-v="' + e.id + '">삭제</button></div>';
    });
    h += '<div class="row2"><button class="btn dashed" data-act="addE" data-v="time">+ 날짜·시간 일정</button><button class="btn dashed" data-act="addE" data-v="range">+ 기간 일정</button></div><p class="muted" style="margin:4px 0 0;font-size:14px">날짜·시간 일정은 병원처럼 그날 정해진 시간에, 기간 일정은 휴가처럼 며칠 동안 보여요. 기간 일정에서 "평소 일정 쉬기"를 켜면 그동안 학교·학원 일정이 나오지 않아요.</p>';
  } else if (seg === 'mi' && mi.allowed) {
    h += miHTML();
} else if (seg === 'words') {
    h += parentWordsHTML();
  } else if (seg === 'homework') {
    (data.homework.week[pDay] || []).slice().sort(byPrio).forEach((r) => {
      const L = LV[r.level] || LV[2];
      h += '<div class="item"><div class="body"><div class="name">' + esc(r.title) + '</div><div class="desc"><span>' + esc(r.subject) + '</span><span class="tag" style="background:' + L.bg + ';color:' + L.fg + '">' + L.label + '</span><span>' + r.minutes + '분</span><span>· ' + ST[r.status] + '</span></div></div>' +
        '<button class="mini" data-act="editH" data-v="' + r.id + '">수정</button><button class="mini del" data-act="delH" data-v="' + r.id + '">삭제</button></div>';
    });
    h += '<button class="btn dashed" data-act="addH">+ 숙제 추가</button><p class="muted" style="margin:4px 0 0;font-size:14px">요일마다 그날 할 숙제를 넣어요. 그날 숙제를 다 하면 도토리 1개!</p>';
  } else {
    const got = STAMP_DAYS.filter((k) => stamps()[k]).length;
    const fc = famCode();
    h += '<div class="box"><h3>가족 연동</h3>' + (fc
      ? '<p>이 폰은 가족 코드로 연결돼 있어요. 다른 가족 폰의 부모 탭 > 설정에서 이 코드를 넣으면, 숙제 완료와 일정이 같이 보여요.</p><div class="jua" style="font-size:22px;letter-spacing:1px;text-align:center;padding:8px;background:#F7F4EF;border-radius:12px;user-select:all">' + esc(showCode(fc)) + '</div>' +
        '<p class="muted" style="font-size:14px;margin:6px 0">' + (sync.status === 'ok' ? '연결됨 · 마지막 확인 ' + clock(new Date(sync.last)) : sync.status === 'off' ? '지금은 인터넷에 연결되지 않았어요. 연결되면 다시 맞춰요.' : '확인 중…') + '</p>' +
        '<div class="row2"><button class="btn" data-act="syncNow">지금 맞추기</button><button class="btn" data-act="syncOff">연동 끊기</button></div>'
      : '<p>엄마·아빠 폰과 아이 폰을 같은 가족 코드로 연결하면, 아이가 숙제를 다 한 것을 부모 폰에서 바로 볼 수 있어요. 한 폰에서 "새 가족 코드 만들기"를 누르고, 다른 폰들에서 그 코드를 넣어 주세요.</p>' +
        '<button class="btn primary" data-act="syncNew">새 가족 코드 만들기 (이 폰의 일정·숙제로 시작)</button>' +
        '<div class="row2" style="margin-top:8px"><input id="famCodeIn" type="text" autocapitalize="characters" autocomplete="off" placeholder="가족 코드 넣기" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px;min-width:0;flex:1"><button class="btn" data-act="syncJoin">연결</button></div>') + '</div>';
    h += '<div class="box"><h3>아이 폰 모드</h3><p>아이 폰에서 켜 두면 아래 "아이 · 부모" 버튼이 사라져요. 부모 탭은 아이 화면 위쪽 날짜를 2초 동안 꾹 누르면 열려요.</p>' +
      '<label class="check"><input id="kidModeChk" type="checkbox"' + (kidMode() ? ' checked' : '') + '>이 폰은 아이 폰이에요</label></div>';
    h += alarmBoxHTML();
    h += '<div class="box"><h3>날씨 지역</h3><p>아이 화면 위쪽 날씨를 어느 지역으로 보여줄지 골라요.</p><select id="placeSel" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 10px;background:#fff;font-size:18px">' + Object.keys(PLACES).map((k) => '<option' + (data.settings.place === k ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div>';
    h += '<div class="box"><h3>새 주는 자동으로 시작돼요</h3><p>매주 월요일이 되면 모든 숙제를 다시 "할 일"로 돌려요. 숙제 내용은 그대로 남아요. 도토리는 한 달 동안 모이고, 5개마다 큰 도토리 1개가 돼요. 다음 달 1일에 새로 모아요. 이번 달 도토리는 지금 ' + monthAcorns(new Date()) + '개예요.</p></div>';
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
  const wk = (week, clean, days) => (days || WEEK).map(([k], i) => { const arr = week[k] || []; return '      "' + k + '": [' + (arr.length ? '\n' + arr.map((x) => '        ' + line(clean(x))).join(',\n') + '\n      ' : '') + ']' + (i < (days || WEEK).length - 1 ? ',' : ''); }).join('\n');
  const sc = (x) => { const o = { start: x.start, end: x.end, place: x.place, type: x.type }; if (x.icon) o.icon = x.icon; if (x.memo) o.memo = x.memo; if (x.bring) o.bring = x.bring; if (x.notes && x.notes.length) o.notes = x.notes; if (x.alarm != null) o.alarm = x.alarm; return o; };
  const hc = (x) => { const o = { id: x.id, title: x.title, subject: x.subject, level: x.level, minutes: x.minutes, status: x.status }; if (x.makeup) o.makeup = true; if (x.weekendDone) o.weekendDone = true; return o; };
  return '{\n  "schedule": {\n    "version": 1,\n    "week": {\n' + wk(data.schedule.week, sc, SWEEK) + '\n    }' + (Object.keys(data.schedule.homeGap || {}).length ? ',\n    "homeGap": ' + JSON.stringify(data.schedule.homeGap) : '') + '\n  },\n  "homework": {\n    "version": 1,\n    "weekOf": "' + data.homework.weekOf + '",\n    "week": {\n' + wk(data.homework.week, hc, SWEEK) + '\n    }\n  },\n  "acorns": { "pastTotal": ' + data.acorns.pastTotal + ', "log": ' + JSON.stringify(data.acorns.log) + (data.acorns.got.length ? ', "got": ' + JSON.stringify(data.acorns.got) : '') + ' },\n  "events": ' + JSON.stringify(data.events) + (data.vocab.words.length ? ',\n  "vocab": ' + JSON.stringify(data.vocab) : '') + ',\n  "settings": { "kidName": ' + JSON.stringify(data.settings.kidName) + ' }\n}';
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
      h += '<div class="overlay" data-act="closeSel" data-self="1"><div class="sheet"><div class="muted" style="font-size:15px;font-weight:500">' + DAYNAME[day] + '요일 · ' + esc(x.subject) + ' · ' + L.label + ' · ' + x.minutes + '분</div><div class="jua" style="font-size:26px">' + esc(x.title) + '</div>';
      COLS.forEach(([k, label]) => { h += '<button class="btn ' + (k === x.status ? 'cur' : '') + '" data-act="move" data-v="' + day + '|' + id + '|' + w + '|' + k + '">' + (k === x.status ? label + ' (지금 여기)' : MOVE_LABEL[k]) + '</button>'; });
      h += '<button class="btn ghostbtn" data-act="closeSel">닫기</button></div></div>';
    }
  }
  if (ui.memo) {
    const m = ui.memo; const r = (data.schedule.week[m.day] || []).find((x) => x.id === m.id);
    if (r) {
      const di = KEYS.indexOf(m.day); const today = new Date(); const dates = [];
      for (let k = 0; dates.length < 8 && k < 70; k++) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + k); if (d.getDay() === di) dates.push(ymd(d)); }
      h += '<div class="overlay"><div class="sheet"><h2 class="jua">' + esc(r.place) + ' 메모</h2><p class="muted" style="margin:0;font-size:14px">' + DAYNAME[m.day] + '요일 ' + ampm(r.start) + ' 일정이에요. 아이 화면 "오늘의 길"에서 이곳을 누르면 다람쥐가 알려줘요.</p>';
      const notes = (r.notes || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      notes.forEach((n) => { h += '<div class="memo-row"><span class="tag" style="background:' + (n.date ? '#FFF1E0;color:#A24B00' : '#E6EFFD;color:#1D4E9E') + '">' + (n.date ? md(n.date) + ' 하루' : '매주') + '</span><span class="memo-text">' + esc(n.text) + '</span><button class="mini" data-act="memoDel" data-v="' + n.id + '" aria-label="메모 지우기">×</button></div>'; });
      if (!notes.length) h += '<p class="muted" style="margin:0;font-size:14px">아직 메모가 없어요.</p>';
      h += '<div class="row2" style="margin-top:6px"><button class="btn' + (m.scope === 'week' ? ' cur' : '') + '" data-act="memoScope" data-v="week">매주</button><button class="btn' + (m.scope === 'date' ? ' cur' : '') + '" data-act="memoScope" data-v="date">날짜 정하기</button></div>';
      if (m.scope === 'date') h += '<label class="f">날짜 (' + DAYNAME[m.day] + '요일만)<select id="m_date">' + dates.map((d) => { const p = d.split('-').map(Number); return '<option value="' + d + '">' + p[1] + '월 ' + p[2] + '일 ' + DAYNAME[m.day] + '요일</option>'; }).join('') + '</select></label>';
      h += '<label class="f">메모<input id="m_text" type="text" maxlength="120" placeholder="예: 리코더 챙기기 / 오늘 쉬어요 / 오늘은 4시에 끝나요"></label>' +
        '<div class="row2"><button class="btn" data-act="memoClose">닫기</button><button class="btn primary" style="flex:2" data-act="memoAdd">메모 넣기</button></div></div></div>';
    }
  }
  if (ui.form) {
    const f = ui.form; const dn = DAYNAME[f.day];
    h += '<div class="overlay"><div class="sheet"><h2 class="jua">' + (f.kind === 'v' ? '영어 단어' : f.kind === 'e' ? (f.type === 'range' ? '기간 일정' : '날짜·시간 일정') : dn + '요일 ' + (f.kind === 's' ? '일정' : '숙제')) + ' ' + (f.id ? '수정' : '추가') + '</h2>';
    if (f.kind === 'v') h += vocabFormHTML(f);
    else if (f.kind === 'e') {
      h += '<label class="f">이름<input id="f_title" type="text" maxlength="15" value="' + esc(f.title) + '" placeholder="' + (f.type === 'range' ? '예: 가족 여행' : '예: 치과') + '"></label>';
      if (f.type === 'range') h += '<div class="row2"><label class="f">시작 날짜<input id="f_from" type="date" value="' + esc(f.from) + '"></label><label class="f">끝 날짜<input id="f_to" type="date" value="' + esc(f.to) + '"></label></div>' +
        '<label class="check"><input id="f_skip" type="checkbox"' + (f.skip ? ' checked' : '') + '>이 기간엔 평소 학교·학원 일정 쉬기</label>';
      else h += '<label class="f">날짜<input id="f_date" type="date" value="' + esc(f.date) + '"></label><div class="row2"><label class="f">시작<input id="f_start" type="time" value="' + esc(f.start) + '"></label><label class="f">끝<input id="f_end" type="time" value="' + esc(f.end) + '"></label></div>';
      h += '<div class="row2"><label class="f" style="flex:0 0 90px">아이콘<input id="f_icon" type="text" value="' + esc(f.icon) + '" placeholder=""></label><label class="f">메모<input id="f_memo" type="text" value="' + esc(f.memo) + '" placeholder="예: 엄마랑 같이 가요"></label></div>';
      if (f.type !== 'range') h += alarmSel(f.alarm);
    } else if (f.kind === 's') {
      h += '<div class="row2"><label class="f">시작<input id="f_start" type="time" value="' + esc(f.start) + '"></label><label class="f">끝<input id="f_end" type="time" value="' + esc(f.end) + '"></label></div>' +
        '<label class="f">종류<select id="f_type">' + ['school', 'academy', 'home'].map((t) => '<option value="' + t + '"' + (f.type === t ? ' selected' : '') + '>' + TYPE[t].label + '</option>').join('') + '</select></label>' +
        '<label class="f">장소 (15자까지, 집이면 비워도 돼요)<input id="f_place" type="text" maxlength="15" value="' + esc(f.place) + '" placeholder="예: 해법수학"></label>' +
        '<div class="row2"><label class="f" style="flex:0 0 90px">아이콘<input id="f_icon" type="text" value="' + esc(f.icon) + '" placeholder=""></label><label class="f">설명<input id="f_memo" type="text" value="' + esc(f.memo) + '" placeholder="예: 저녁 식사"></label></div>' + alarmSel(f.alarm);
    } else {
      h += '<label class="f">숙제 이름<input id="f_title" type="text" value="' + esc(f.title) + '" placeholder="예: 연산 2장"></label>' +
        '<label class="f">과목 · 학원<input id="f_subject" type="text" value="' + esc(f.subject) + '" placeholder="예: 해법수학"></label>' +
        '<div class="row2"><label class="f">우선순위<select id="f_level">' + [3, 2, 1].map((l) => '<option value="' + l + '"' + (Number(f.level) === l ? ' selected' : '') + '>' + LV[l].label + '</option>').join('') + '</select></label>' +
        '<label class="f">걸리는 시간(분)<input id="f_minutes" type="number" inputmode="numeric" min="5" step="5" value="' + esc(f.minutes) + '"></label></div>' +
'';
    }
    h += '<div class="row2" style="margin-top:4px"><button class="btn" data-act="cancelForm">취소</button><button class="btn primary" style="flex:2" data-act="saveForm">저장</button></div>' +
      (f.id ? '<button class="textdel" data-act="delForm">' + (f.kind === 'h' ? '이 숙제 지우기' : f.kind === 'v' ? '이 단어 지우기' : '이 일정 지우기') + '</button>' : '') + '</div></div>';
  }
  if (ui.celebrate) {
    const k = ui.celebrate; const n = monthAcorns(new Date()); const all = n > 0 && n % 5 === 0;
    h += '<div class="overlay" style="align-items:center" data-act="closeCele" data-self="1"><div class="sheet" style="border-radius:28px;margin:20px;align-items:center;text-align:center;gap:8px">' +
      squirrelSVG(120, true) + '<div style="display:flex;gap:4px">' + acornSVG(56, true) + '</div>' +
      '<div class="jua" style="font-size:28px">' + (all ? '큰 도토리가 됐어요!' : DAYNAME[k] + '요일 도토리 받았어요!') + '</div>' +
      '<p class="muted" style="margin:0;font-size:17px">' + (all ? '도토리 5개가 모여서 큰 도토리 ' + (n / 5) + '개가 됐어요. 다람쥐가 정말 행복해요!' : '숙제를 다 했어요. 이번 달 도토리 ' + n + '개예요!') + '</p>' +
      '<button class="btn primary" style="width:100%;margin-top:8px" data-act="closeCele">좋아요!</button></div></div>';
  }
  if (ui.toast) h += '<div class="toast" role="status">' + esc(ui.toast) + '</div>';
  return h;
}

function navHTML() {
  if (kidMode()) return '';
  return '<nav class="tabs"><div><button class="tab ' + (ui.tab === 'kid' ? 'on' : '') + '" data-act="tab" data-v="kid" aria-label="아이">' + kidIcon + '</button>' +
    '<button class="tab ' + (ui.tab === 'parent' ? 'on' : '') + '" data-act="tab" data-v="parent" aria-label="부모">' + lockIcon + '</button></div></nav>';
}

function render() {
  const app = document.getElementById('app');
  let main;
  if (ui.tab === 'kid') { main = kidTabsHTML() + '<div class="kpane' + (ui.slide ? ' slide-' + ui.slide : '') + '">' + (ui.kidTab === 'now' ? kidNowHTML() : ui.kidTab === 'words' && hasVocab() ? kidWordsHTML() : kidHwHTML()) + '</div>'; ui.slide = null; }
  else main = parentHTML();
  app.innerHTML = main + navHTML() + overlaysHTML();
  const imp = document.getElementById('importFile');
  const vf = document.getElementById('vocabFile'); if (vf) vf.addEventListener('change', () => { const f = vf.files && vf.files[0]; vf.value = ''; if (!f) return; const r = new FileReader(); r.onload = () => { const t = String(r.result || ''); if (!parseVocab(t)) { toast('단어 파일을 읽을 수 없어요. 모양을 확인해 주세요.'); return; } ui.vPasteText = t; toast('파일을 열었어요. 아래에서 바꾸기나 더하기를 눌러 주세요'); }; r.readAsText(f); });
  const km = document.getElementById('kidModeChk'); if (km) km.addEventListener('change', () => act.setKidMode(km.checked));
  const fi = document.getElementById('f_icon'); if (fi) fi.addEventListener('input', () => { if (fi.isComposing) return; const g = graphemes(fi.value.trim()); if (g.length > 1) fi.value = g[g.length - 1]; });
  const hgc = document.getElementById('homeGapChk'); if (hgc) hgc.addEventListener('change', () => { const k = ui.pDay || 'mon'; data.schedule.homeGap = data.schedule.homeGap || {}; if (hgc.checked) delete data.schedule.homeGap[k]; else data.schedule.homeGap[k] = false; save(); render(); });
  const ak = document.getElementById('alarmChk'); if (ak) ak.addEventListener('change', () => act.setAlarmOn(ak.checked));
  document.body.classList.toggle('kidmode', kidMode());
  const ps = document.getElementById('placeSel'); if (ps) ps.addEventListener('change', () => act.setPlace());
  if (imp) imp.addEventListener('change', () => { const f = imp.files && imp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => importText(String(r.result)); r.readAsText(f); });
  const pin = document.getElementById('pin');
  if (pin) { pin.addEventListener('input', () => { if (pin.value.length === 4) act.unlock(); }); }
  fitWords();
  if (famCode() !== mi.code) miCheck(); // 가족 코드가 바뀌면 MI어학원 메뉴를 다시 확인
}
// 긴 단어는 글자를 줄여서라도 한 줄에 (40px → 최소 16px)
function fitWords() {
  document.querySelectorAll('.v-word').forEach((el) => {
    const top = el.parentElement; if (!top) return;
    const spk = top.querySelector('.v-spk');
    const room = top.clientWidth - (spk ? spk.offsetWidth + 8 : 0);
    if (room <= 0) return;
    let size = 40; el.style.fontSize = size + 'px';
    while (el.scrollWidth > room && size > 16) { size -= 2; el.style.fontSize = size + 'px'; }
  });
}
window.addEventListener('resize', fitWords);

let toastTimer = null; let tipTimer = null;
function toast(msg) { ui.toast = msg; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast = ''; render(); }, 2200); }

/* ---------- 동작 ---------- */
function move(day, id, status, weekendBoard) {
  const before = stamps();
  data.homework.week[day] = (data.homework.week[day] || []).map((x) => (x.id === id ? Object.assign({}, x, { status }, weekendBoard ? { weekendDone: status === 'done' } : {}) : x));
  if (status !== 'done') data.acorns.got = (data.acorns.got || []).filter((k) => k !== day);
  lockStamps();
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
  unlock: () => { const el = document.getElementById('pin'); const pin = localStorage.getItem(PIN_KEY) || DEFAULT_PIN; if (el && el.value === pin) { ui.unlocked = true; render(); } else if (el && el.value.length === 4) { el.value = ''; toast('비밀번호가 달라요'); } },
  lock: () => { ui.unlocked = false; ui.tab = 'kid'; render(); },
  pSeg: (v) => { ui.pSeg = v; render(); },
  pDay: (v) => { ui.pDay = v; render(); },
  addS: () => { ui.form = { kind: 's', day: ui.pDay || 'mon', id: null, start: '15:00', end: '16:00', type: 'academy', place: '', icon: '', memo: '', bring: '', alarm: null }; render(); },
  editS: (v) => { const d = ui.pDay || 'mon'; const r = data.schedule.week[d].find((x) => x.id === v); if (r) { ui.form = Object.assign({ kind: 's', day: d }, r); render(); } },
  addH: () => { ui.form = { kind: 'h', day: hwPDay(), id: null, title: '', subject: '', level: 2, minutes: 20, makeup: false }; render(); },
  editH: (v) => { const d = hwPDay(); const r = data.homework.week[d].find((x) => x.id === v); if (r) { ui.form = Object.assign({ kind: 'h', day: d }, r); render(); } },
  addE: (v) => { const t = ymd(new Date()); ui.form = { kind: 'e', type: v === 'range' ? 'range' : 'time', id: null, title: '', icon: '', memo: '', date: t, start: '10:00', end: '11:00', from: t, to: t, skip: true }; render(); },
  editE: (v) => { const r = data.events.find((x) => x.id === v); if (r) { ui.form = Object.assign({}, r, { kind: 'e', type: r.kind }); render(); } },
  delS: (v) => { const d = ui.pDay || 'mon'; const r = (data.schedule.week[d] || []).find((x) => x.id === v); if (!r || !confirm('"' + r.place + '" 일정을 지울까요?')) return; data.schedule.week[d] = data.schedule.week[d].filter((x) => x.id !== v); save(); render(); toast('일정을 지웠어요'); },
  delH: (v) => { const d = hwPDay(); const r = (data.homework.week[d] || []).find((x) => x.id === v); if (!r || !confirm('"' + r.title + '" 숙제를 지울까요?')) return; data.homework.week[d] = data.homework.week[d].filter((x) => x.id !== v); save(); render(); toast('숙제를 지웠어요'); },
  delE: (v) => { const r = data.events.find((x) => x.id === v); if (!r || !confirm('"' + r.title + '" 일정을 지울까요?')) return; data.events = data.events.filter((x) => x.id !== v); save(); render(); toast('일정을 지웠어요'); },
  syncNew: async () => {
    const c = newCode(); localStorage.setItem(SYNC_CODE_KEY, c); localStorage.setItem(SYNC_AT_KEY, String(Date.now()));
    watchSendSoon(); await push(); toast(sync.status === 'ok' ? '가족 코드를 만들었어요' : '인터넷 연결을 확인해 주세요'); render();
  },
  syncJoin: async () => {
    const c = field('famCodeIn').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length < 16) { toast('가족 코드 16자리를 넣어 주세요'); return; }
    try {
      const r = await fetch(famURL(c), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      const v = await r.json();
      if (!v || !v.data) { toast('그 가족 코드를 찾을 수 없어요'); return; }
      if (!confirm('이 폰의 일정·숙제를 가족 코드의 내용으로 바꿀까요?')) return;
      localStorage.setItem(SYNC_CODE_KEY, c); localStorage.setItem(SYNC_AT_KEY, '0');
      await pull(true); rollWeek(); toast('가족 코드로 연결했어요'); render();
    } catch (e) { toast('인터넷 연결을 확인해 주세요'); }
  },
  syncNow: async () => { await pull(); if (sync.status === 'ok') push(); rollWeek(); render(); },
  syncOff: () => { if (!confirm('이 폰의 가족 연동을 끊을까요? 이 폰의 내용은 그대로 남아요.')) return; localStorage.removeItem(SYNC_CODE_KEY); sync.status = ''; watchSendSoon(); render(); },
  setPlace: () => { const v = field('placeSel'); if (!PLACES[v] || v === data.settings.place) return; data.settings.place = v; save(); loadWeather(true); toast(v + ' 날씨로 바꿨어요'); },
  poke: () => { if (ui.poke) return; ui.poke = POKES[Math.floor(Math.random() * POKES.length)]; render(); setTimeout(() => { ui.poke = null; render(); }, 1400); },
  delForm: () => {
    const f = ui.form; if (!f || !f.id) return;
    if (!confirm(f.kind === 'h' ? '이 숙제를 지울까요?' : f.kind === 'v' ? '이 단어를 지울까요?' : '이 일정을 지울까요?')) return;
    if (f.kind === 'v') data.vocab.words = data.vocab.words.filter((x) => x.id !== f.id);
    else if (f.kind === 'e') data.events = data.events.filter((x) => x.id !== f.id);
    else if (f.kind === 's') data.schedule.week[f.day] = data.schedule.week[f.day].filter((x) => x.id !== f.id);
    else data.homework.week[f.day] = data.homework.week[f.day].filter((x) => x.id !== f.id);
    save(); ui.form = null; render();
  },
  alarmTest: () => { const at = Date.now() + 60000; alarmSync(true, [{ id: 'test-' + at, at, title: '시험 알림이에요! 잘 울리나요?' }]).then(() => toast(alarmState.count ? '1분 뒤에 울려요. 앱을 닫고 기다려 보세요' : '알림을 맞추지 못했어요')); },
  setAlarmOn: (on) => { if (on) localStorage.setItem(ALARM_ON_KEY, '1'); else localStorage.removeItem(ALARM_ON_KEY); alarmSync(true).then(() => { toast(on ? (alarmState.count ? '알림 ' + alarmState.count + '개를 맞췄어요' : '알림을 켰어요') : '이 폰의 알림을 껐어요'); }); },
  setKidMode: (on) => { if (on) localStorage.setItem(KIDMODE_KEY, '1'); else localStorage.removeItem(KIDMODE_KEY); toast(on ? '아이 폰 모드를 켰어요. 날짜를 2초 꾹 누르면 부모 탭이 열려요' : '아이 폰 모드를 껐어요'); },
  toKid: () => { ui.unlocked = false; ui.tab = 'kid'; ui.form = null; render(); window.scrollTo(0, 0); },
  acornFold: (v) => { if (v === '1') localStorage.setItem(ACORNFOLD_KEY, '1'); else localStorage.removeItem(ACORNFOLD_KEY); render(); },
  stopTip: (v) => { ui.tip = Number(v); render(); },
  memoS: (v) => { ui.memo = { day: ui.pDay || 'mon', id: v, scope: 'week' }; render(); },
  memoScope: (v) => { ui.memo.scope = v; render(); },
  memoAdd: () => {
    const m = ui.memo; const r = (data.schedule.week[m.day] || []).find((x) => x.id === m.id); if (!r) return;
    const text = field('m_text').slice(0, 120); if (!text) { toast('메모 내용을 적어 주세요'); return; }
    const date = m.scope === 'date' ? field('m_date') : '';
    const today = ymd(new Date());
    r.notes = (r.notes || []).filter((n) => !n.date || n.date >= today).concat([{ id: 'n' + uid(), date, text }]);
    save(); toast('메모를 넣었어요'); render();
  },
  memoDel: (v) => { const m = ui.memo; const r = (data.schedule.week[m.day] || []).find((x) => x.id === m.id); if (!r) return; r.notes = (r.notes || []).filter((n) => n.id !== v); save(); render(); },
  memoClose: () => { ui.memo = null; render(); },
  cancelForm: () => { ui.form = null; render(); },
  saveForm: () => {
    const f = ui.form; if (!f) return;
    if (f.kind === 'v') {
      const row = normWord({ id: f.id || 'v' + uid(), word: field('f_word'), pos: field('f_pos'), meaning: field('f_meaning'), example: field('f_example'), exWord: f.exWord && field('f_example') === f.example ? f.exWord : '', syn: field('f_syn'), ant: field('f_ant') });
      if (!row) { toast('영어 단어를 적어 주세요'); return; }
      if (!f.id && data.vocab.words.length >= VOCAB_MAX) { toast('단어는 ' + VOCAB_MAX + '개까지 넣을 수 있어요'); return; }
      data.vocab.words = f.id ? data.vocab.words.map((x) => (x.id === f.id ? row : x)) : data.vocab.words.concat([row]);
      ui.vocab = null;
    } else if (f.kind === 'e') {
      const row = { id: f.id || 'e' + uid(), kind: f.type, title: field('f_title').slice(0, PLACE_MAX) || (f.type === 'range' ? '특별한 날' : '특별 일정'), icon: oneIcon(field('f_icon')), memo: field('f_memo'), date: '', start: '10:00', end: '11:00', from: '', to: '', skip: true, alarm: f.type === 'range' ? null : alarmVal(field('f_alarm')) };
      if (f.type === 'range') {
        row.from = field('f_from'); row.to = field('f_to') || row.from; row.skip = !!field('f_skip');
        if (!row.from) { toast('시작 날짜를 골라 주세요'); return; }
        if (row.to < row.from) { toast('끝 날짜가 시작 날짜보다 늦어야 해요'); return; }
      } else {
        row.date = field('f_date'); row.start = field('f_start') || '10:00'; row.end = field('f_end') || '11:00';
        if (!row.date) { toast('날짜를 골라 주세요'); return; }
        if (toMin(row.end) <= toMin(row.start)) { toast('끝나는 시간이 시작보다 늦어야 해요'); return; }
      }
      data.events = f.id ? data.events.map((x) => (x.id === f.id ? row : x)) : data.events.concat([row]);
    } else if (f.kind === 's') {
      const type = field('f_type') || 'academy';
      const row = { id: f.id || 's' + uid(), start: field('f_start') || '15:00', end: field('f_end') || '16:00', type, place: type === 'home' ? '집' : (field('f_place').slice(0, PLACE_MAX) || '학원'), icon: oneIcon(field('f_icon')), memo: field('f_memo'), bring: '', alarm: alarmVal(field('f_alarm')), notes: ((data.schedule.week[f.day] || []).find((x) => x.id === f.id) || {}).notes || [] };
      if (toMin(row.end) <= toMin(row.start)) { toast('끝나는 시간이 시작보다 늦어야 해요'); return; }
      const list = data.schedule.week[f.day];
      data.schedule.week[f.day] = f.id ? list.map((x) => (x.id === f.id ? row : x)) : list.concat([row]);
    } else {
      const list = data.homework.week[f.day]; const old = list.find((x) => x.id === f.id);
      const row = { id: f.id || 'h' + uid(), title: field('f_title') || '새 숙제', subject: field('f_subject'), level: Number(field('f_level')) || 2, minutes: Number(field('f_minutes')) || 10, status: old ? old.status : 'todo', makeup: false, weekendDone: old ? old.weekendDone : false };
      data.homework.week[f.day] = f.id ? list.map((x) => (x.id === f.id ? row : x)) : list.concat([row]);
    }
    save(); ui.form = null; render();
  },
  export: () => download('daramjwi-data.json', exportText(), 'application/json'),
  paste: () => { const t = field('pasteBox'); if (t) importText(t); },
  vMode: (v) => { const V = vocabUI(); V.mode = v; if (v === 'quiz') V.quiz = null; render(); },
  vGo: (v) => { const V = vocabUI(); V.i = Math.max(0, Math.min(data.vocab.words.length - 1, V.i + Number(v))); V.flip = false; render(); },
  vJump: (v) => { const V = vocabUI(); V.i = Number(v) || 0; V.flip = false; render(); },
  vSpeak: (v) => speak(v),
  vPick: (v) => { const Q = vocabUI().quiz; if (!Q) return; const q = Q.qs[Q.n]; if (!q || q.picked != null) return; q.picked = Number(v); if (q.picked === q.i) Q.score++; else Q.wrong.push(q.i); render(); },
  vNext: () => { const Q = vocabUI().quiz; if (!Q) return; Q.n++; render(); window.scrollTo(0, 0); },
  vQuizAgain: (v) => { const V = vocabUI(); V.quiz = makeQuiz(v === 'wrong' && V.quiz ? V.quiz.wrong : null); render(); window.scrollTo(0, 0); },
  vSetTitle: () => { data.vocab.title = field('vTitle').slice(0, 30); save(); toast('제목을 저장했어요'); },
  addV: () => { ui.form = { kind: 'v', id: null, word: '', pos: '', meaning: '', example: '', exWord: '', syn: [], ant: [] }; render(); },
  editV: (v) => { const r = data.vocab.words.find((x) => x.id === v); if (r) { ui.form = Object.assign({ kind: 'v' }, r); render(); } },
  delV: (v) => { const r = data.vocab.words.find((x) => x.id === v); if (!r || !confirm('"' + r.word + '" 단어를 지울까요?')) return; data.vocab.words = data.vocab.words.filter((x) => x.id !== v); ui.vocab = null; save(); render(); toast('단어를 지웠어요'); },
  vPaste: (v) => {
    const got = parseVocab(field('vocabPaste')); if (!got) { toast('단어를 읽을 수 없어요. 모양을 확인해 주세요.'); return; }
    if (v === 'replace') { if (data.vocab.words.length && !confirm('지금 단어 ' + data.vocab.words.length + '개를 지우고 새 단어 ' + got.words.length + '개로 바꿀까요?')) return; data.vocab = { title: got.title || data.vocab.title, words: got.words }; }
    else data.vocab = normVocab({ title: data.vocab.title || got.title, words: data.vocab.words.concat(got.words) });
    ui.vocab = null; ui.vPasteText = ''; save(); render(); toast('단어 ' + got.words.length + '개를 넣었어요');
  },
  vClear: () => { if (!confirm('단어를 모두 지울까요?')) return; data.vocab = { title: '', words: [] }; ui.vocab = null; if (ui.kidTab === 'words') ui.kidTab = 'now'; save(); render(); },
  setName: () => { data.settings.kidName = field('kidName').slice(0, 20); save(); toast('이름을 저장했어요'); },
  setPin: () => { const p = field('newPin'); if (!/^\d{4}$/.test(p)) { toast('숫자 4자리로 넣어 주세요'); return; } localStorage.setItem(PIN_KEY, p); toast('비밀번호를 바꿨어요'); }
};

/* ---------- MI어학원 (부모 탭) ----------
   우리 가족 코드일 때만 부모 탭에 "MI어학원"이 보여요. 저장소가 공개라서 가족 코드는 해시값으로만 비교해요.
   아이디·비밀번호는 아이폰 키체인(네이티브 MiAcademy 플러그인)에만 저장하고, 여기서는 페이지 HTML만 받아서 읽어요.
   - 숙제: 숙제 목록(homework.list)의 내용 + 숙제 달력(homework.cal)의 제출 날짜, 월·금만, 지난주·이번주·다음주
   - 데일리 리포트: grading.list + 각 리포트(grading.view)의 선생님 코멘트 */
const MI_FAM_HASH = 'b794e778aa685deb1ecfe111383bbb67f3ed149af889f3a1736d3f95e01e0fc4';
const MI_DAYS = [1, 5]; // 아이가 가는 요일: 월, 금
const mi = { code: null, allowed: false, acc: null, view: 'hw', busy: false, err: '' };
// SHA-256 (앱 화면 주소 capacitor://에서는 crypto.subtle이 없을 수 있어서 직접 계산해요)
function miSha256(str) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bytes = Array.from(new TextEncoder().encode(str)); const bitLen = bytes.length * 8;
  bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 0xff);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n)); const W = new Array(64);
  for (let o = 0; o < bytes.length; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3); const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
const miHash = (t) => miSha256('daramjwi-mi:' + String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''));
function miCheck() {
  const c = famCode(); mi.code = c;
  let ok = false;
  try { ok = !!c && miHash(c) === MI_FAM_HASH; } catch (e) { ok = false; }
  if (ok === mi.allowed) return;
  mi.allowed = ok;
  if (!ok && ui.pSeg === 'mi') ui.pSeg = 'schedule';
  if (ui.tab === 'parent') render();
}
const miErrText = (e) => {
  const m = String((e && e.message) || e || '');
  if (m.includes('NO_ACCOUNT')) return '';
  if (m.includes('LOGIN_FAILED')) return '로그인이 안 돼요. 아이디·비밀번호를 확인해서 다시 넣어 주세요.';
  if (m.includes('NETWORK')) return '어학원 사이트에 연결하지 못했어요. 인터넷을 확인하고 새로고침을 눌러 주세요.';
  return '불러오지 못했어요. (' + m + ')';
};
async function miPage(query) {
  const r = await window.Capacitor.nativePromise('MiAcademy', 'page', { query });
  return new DOMParser().parseFromString(r.html || '', 'text/html');
}
// <br>과 블록 태그를 줄바꿈으로 살려서 글자만 꺼내요
function miText(el) {
  if (!el) return '';
  const c = el.cloneNode(true);
  c.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
  c.querySelectorAll('p,div,li,tr,h1,h2,h3,h4').forEach((b) => b.append('\n'));
  return c.textContent.split('\n').map((l) => l.replace(/[\s\u00a0]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const miDate = (y, m, d) => new Date(y, m - 1, d);
const miMonday = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const miNorm = (s) => s.replace(/<<\s*시험\s*>>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

function miParseHwList(doc) {
  const t = Array.from(doc.querySelectorAll('table')).find((x) => /Parent Reply/.test(x.textContent));
  if (!t) return [];
  return Array.from(t.querySelectorAll('tr')).map((tr) => Array.from(tr.children)).filter((c) => c.length >= 5 && c[0].tagName === 'TD').map((c) => {
    const subjLines = miText(c[2]).split('\n').filter(Boolean);
    const dm = subjLines.join(' ').match(/\((Mon|Tue|Wed|Thu|Fri|Sat|Sun)\)\s*([\d:~\s-]*)/);
    const text = miText(c[4]);
    return { week: Number(c[0].textContent.trim()) || 0, cls: c[1].textContent.trim(), subject: subjLines[0] || '', day: dm ? dm[1] : '', time: dm ? dm[2].trim() : '', teacher: c[3].textContent.trim(), text, test: /<<\s*시험\s*>>/.test(text) };
  });
}
function miParseCal(doc, y, m) {
  const out = [];
  doc.querySelectorAll('table.t_homework td').forEach((td) => {
    const dayEl = td.querySelector('.day'); if (!dayEl) return;
    const d = parseInt(dayEl.textContent, 10); if (!d) return;
    td.querySelectorAll('.homework li').forEach((li) => out.push({ date: miDate(y, m, d), subject: miNorm(li.textContent), test: /시험/.test(li.textContent) }));
  });
  return out;
}
function miParseView(doc) {
  const res = { grades: [], remarks: '' };
  doc.querySelectorAll('table.hybrid_TableWrite tr').forEach((tr) => {
    const ths = tr.querySelectorAll('th'); const tds = tr.querySelectorAll('td');
    if (ths.length !== 1) return; // 반·날짜 줄(제목칸 2개)과 Grade/Comment 머리줄은 건너뛰어요
    const name = ths[0].textContent.trim();
    if (name === 'Remarks' && tds.length) res.remarks = miText(tds[0]);
    else if (name && tds.length >= 2) res.grades.push({ name, grade: tds[0].textContent.trim(), comment: miText(tds[1]) });
  });
  return res;
}
/* 한 번 불러온 숙제·리포트는 이 폰에 저장해 두고 다시 조회하지 않아요. 날짜마다 "새로고침"으로 그날만 다시 불러와요. */
const MI_STORE_KEY = 'daramjwi-mi-v1';
const MI_AUTO_GAP = 6 * 3600 * 1000; // 빠진 날짜·새 리포트는 6시간에 한 번만 저절로 확인해요
let miStore = (() => { try { return JSON.parse(localStorage.getItem(MI_STORE_KEY)) || {}; } catch (e) { return {}; } })();
miStore.hw = miStore.hw || {}; miStore.rep = miStore.rep || {}; miStore.at = miStore.at || {};
const miSave = () => { try { localStorage.setItem(MI_STORE_KEY, JSON.stringify(miStore)); } catch (e) { /* 저장 공간이 없어도 화면은 그대로 */ } };
function miWindow() {
  const from = miMonday(new Date()); from.setDate(from.getDate() - 7);
  const days = [];
  for (let i = 0; i < 21; i++) { const d = new Date(from); d.setDate(d.getDate() + i); if (MI_DAYS.includes(d.getDay())) days.push(ymd(d)); }
  return days;
}
// 숙제 목록(날짜 없음, 주차만) + 달력(제출일)을 짝지어서 { 'YYYY-MM-DD': [숙제…] } 로 돌려줘요
async function miFetchHw(fromDs) {
  const p = fromDs.split('-').map(Number);
  const end = new Date(); end.setDate(end.getDate() + 28);
  const months = [];
  for (let d = new Date(p[0], p[1] - 1, 1); d <= end; d.setMonth(d.getMonth() + 1)) months.push([d.getFullYear(), d.getMonth() + 1]);
  const [l0, l1, ...cals] = await Promise.all([miPage('go=homework.list&mid=41&start=0'), miPage('go=homework.list&mid=41&start=10')]
    .concat(months.map(([y, m]) => miPage('go=homework.cal&mid=41&year=' + y + '&month=' + m))));
  const list = miParseHwList(l0).concat(miParseHwList(l1)).map((h, i) => Object.assign(h, { ord: i })); // 사이트 목록 순서 = 최신부터
  const cal = cals.flatMap((doc, i) => miParseCal(doc, months[i][0], months[i][1]));
  // 과목마다 최신 숙제부터 달력의 최신 제출일과 짝지어요
  const bySubj = {};
  list.forEach((h) => { (bySubj[miNorm(h.subject)] = bySubj[miNorm(h.subject)] || []).push(h); });
  const out = {};
  Object.keys(bySubj).forEach((k) => {
    // 새 학기·새해에는 Week 번호가 1부터 다시 시작해서, 번호가 아니라 목록 순서(최신부터)로 짝지어요
    const hs = bySubj[k].sort((a, b) => a.ord - b.ord);
    const ds = cal.filter((c) => c.subject === k).map((c) => c.date).sort((a, b) => b - a);
    hs.forEach((h, i) => { if (!ds[i]) return; const key = ymd(ds[i]); (out[key] = out[key] || []).push({ week: h.week, subject: h.subject, time: h.time, teacher: h.teacher, text: h.text, test: h.test }); });
  });
  Object.values(out).forEach((a) => a.sort((x, y) => x.time.localeCompare(y.time)));
  return out;
}
async function miLoadHw(onlyDs) {
  const today = ymd(new Date());
  const win = miWindow();
  const got = await miFetchHw(onlyDs || win[0]);
  const now = Date.now();
  (onlyDs ? [onlyDs] : win).forEach((ds) => {
    if (got[ds]) miStore.hw[ds] = { at: now, items: got[ds] };
    else if (ds <= today || onlyDs) miStore.hw[ds] = { at: now, items: [] }; // 지난 날짜는 '없음'도 기억해요
  });
  if (!onlyDs) miStore.at.hw = now;
  Object.keys(miStore.hw).forEach((ds) => { if (ds < win[0]) delete miStore.hw[ds]; }); // 오래된 건 정리
  miSave();
}
function miRepRow(c) {
  const a = c[c.length - 1].querySelector('a') || c[0].closest('tr').querySelector('a[href*="grading.view"]');
  const num = a ? ((a.getAttribute('href') || '').match(/num=(\d+)/) || [])[1] : '';
  return { date: c[0].textContent.trim(), cls: c[1].textContent.trim(), subject: c[2].textContent.trim(), teacher: c[3].textContent.trim(), part: c[5].textContent.trim(), hwc: c[6].textContent.trim(), num };
}
async function miLoadRep(onlyDs) {
  const doc = await miPage('go=grading.list&mid=40&start=0');
  const t = Array.from(doc.querySelectorAll('table')).find((x) => /Participation/.test(x.textContent));
  const rows = t ? Array.from(t.querySelectorAll('tr')).map((tr) => Array.from(tr.children)).filter((c) => c.length >= 7 && c[0].tagName === 'TD' && /^\d{4}-\d{2}-\d{2}$/.test(c[0].textContent.trim())).map(miRepRow).filter((r) => r.num) : [];
  const keepFrom = ymd(miMonday(miParse(miWindow()[0])));
  rows.splice(0, rows.length, ...rows.filter((r) => r.date >= keepFrom)); // 지지난주 이전은 불러오지도 않아요
  // 처음 보는 리포트, 또는 고른 날짜의 리포트만 선생님 코멘트를 불러와요
  const need = rows.filter((r) => (onlyDs ? r.date === onlyDs : !(miStore.rep[r.num] && miStore.rep[r.num].grades)));
  for (let i = 0; i < need.length; i += 3) {
    await Promise.all(need.slice(i, i + 3).map(async (r) => { try { Object.assign(r, miParseView(await miPage('go=grading.view&mid=40&num=' + r.num))); } catch (e) { r.fail = true; } }));
  }
  rows.forEach((r) => { if (!miStore.rep[r.num] || need.includes(r)) miStore.rep[r.num] = r; });
  if (onlyDs) Object.keys(miStore.rep).forEach((n) => { if (miStore.rep[n].date === onlyDs && !rows.some((r) => r.num === n)) delete miStore.rep[n]; });
  // 지지난주 이전 리포트는 정리 (숙제와 같이 지난주 월요일부터만 남겨요)
  const cutDs = keepFrom;
  Object.keys(miStore.rep).forEach((n) => { if (miStore.rep[n].date < cutDs) delete miStore.rep[n]; });
  if (!onlyDs) miStore.at.rep = Date.now();
  miSave();
}
function miNeedsAuto(v) {
  if (Date.now() - (miStore.at[v] || 0) < MI_AUTO_GAP) return false;
  if (v === 'rep') return true;
  const soon = ymd(new Date(Date.now() + 10 * 864e5));
  return !miStore.at.hw || miWindow().some((ds) => !miStore.hw[ds] && ds <= soon); // 아직 없는 날짜가 있을 때만
}
// key: 'hw' / 'rep' (빠진 것만) 또는 'hw|YYYY-MM-DD' / 'rep|YYYY-MM-DD' (그날만 다시)
async function miLoad(key) {
  if (mi.busy) return;
  const [v, ds] = key.split('|');
  mi.busy = key; mi.err = ''; render();
  try {
    if (v === 'hw') await miLoadHw(ds); else await miLoadRep(ds);
    if (ds) toast(miMD(miParse(ds)) + ' ' + (v === 'hw' ? '숙제' : '리포트') + '를 다시 불러왔어요');
  } catch (e) {
    if (String((e && e.message) || e).includes('NO_ACCOUNT')) mi.acc = { has: false };
    mi.err = miErrText(e);
  }
  mi.busy = false;
  if (ui.tab === 'parent' && ui.pSeg === 'mi') render();
}
async function miLoadAcc() {
  try { mi.acc = await window.Capacitor.nativePromise('MiAcademy', 'account', {}); } catch (e) { mi.acc = { has: false }; mi.err = miErrText(e); }
  render();
}
const miParse = (ds) => { const p = ds.split('-').map(Number); return miDate(p[0], p[1], p[2]); };
const miMD = (d) => (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')';
const MI_SUBJ = { 'textbook & vocabulary': ['#E6EFFD', '#1D4E9E'], 'science': ['#E3F4EA', '#1F6B40'], 'writing & grammar': ['#ECE6FA', '#4B3A8C'], 'novel': ['#FFE6DA', '#8F3A12'] };
function miTag(subject) {
  const c = MI_SUBJ[miNorm(subject)] || ['#EDE6DC', '#5A4A3E'];
  return '<span class="mi-tag" style="background:' + c[0] + ';color:' + c[1] + '">' + esc(subject) + '</span>';
}
// 숙제 글에서 페이지(pg. 356-376, pp. 12 & 14 …)를 굵게·색으로 보여줘요
const MI_PG = /\b(?:pg|pp|p)\.\s*\d+(?:\s*(?:-|–|~|,|&|and)\s*\d+)*/gi;
function miRich(text) {
  let h = ''; let i = 0; let m;
  MI_PG.lastIndex = 0;
  while ((m = MI_PG.exec(text))) { h += esc(text.slice(i, m.index)) + '<b class="mi-pg">' + esc(m[0]) + '</b>'; i = m.index + m[0].length; }
  return h + esc(text.slice(i));
}
function miDayHead(ds, v, label) {
  const busy = mi.busy === v + '|' + ds;
  return '<div class="mi-day' + (ds === ymd(new Date()) ? ' today' : '') + '"><span>' + label + '</span><button class="mini mi-re" data-act="miRe" data-v="' + v + '|' + ds + '"' + (mi.busy ? ' disabled' : '') + '>' + (busy ? '<span class="spin"></span>불러오는 중' : '↻ 새로고침') + '</button></div>';
}
function miHwHTML() {
  const win = miWindow(); const mon = miMonday(new Date());
  let h = '';
  [['다음주', 7], ['이번주', 0], ['지난주', -7]].forEach(([label, off]) => { // 최근 날짜가 위로
    const s = new Date(mon); s.setDate(s.getDate() + off); const e = new Date(s); e.setDate(e.getDate() + 6);
    h += '<h3 class="mi-week">' + label + ' <span class="muted">' + (s.getMonth() + 1) + '/' + s.getDate() + ' ~ ' + (e.getMonth() + 1) + '/' + e.getDate() + '</span></h3>';
    win.filter((ds) => ds >= ymd(s) && ds <= ymd(e)).reverse().forEach((ds) => {
      h += miDayHead(ds, 'hw', miMD(miParse(ds)) + ' 제출');
      const c = miStore.hw[ds];
      if (!c) { h += '<p class="muted mi-empty">' + (mi.busy === 'hw' ? '<span class="spin"></span>불러오고 있어요' : '아직 안 불러왔어요. 새로고침을 눌러 주세요.') + '</p>'; return; }
      if (!c.items.length) { h += '<p class="muted mi-empty">숙제가 없어요' + (ds > ymd(new Date()) ? ' (아직 안 올라왔을 수 있어요)' : '') + '</p>'; return; }
      c.items.forEach((x) => {
        h += '<div class="box mi-card"><div class="mi-head">' + miTag(x.subject) + (x.test ? '<span class="mi-tag" style="background:#FDE4E1;color:#A12A1C">시험</span>' : '') + '<span class="muted">' + esc([x.time, x.teacher, 'Week ' + x.week].filter(Boolean).join(' · ')) + '</span></div><div class="mi-text">' + miRich(x.text) + '</div></div>';
      });
    });
  });
  return h;
}
function miRepHTML() {
  const rows = Object.values(miStore.rep).sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject));
  if (!rows.length) return '<p class="muted">' + (mi.busy ? '<span class="spin"></span>데일리 리포트를 불러오고 있어요' : '아직 불러온 데일리 리포트가 없어요.') + '</p>';
  let h = ''; let last = '';
  rows.forEach((r) => {
    if (r.date !== last) { h += miDayHead(r.date, 'rep', miMD(miParse(r.date))); last = r.date; }
    h += '<div class="box mi-card"><div class="mi-head">' + miTag(r.subject) + '<span class="muted">' + esc(r.teacher) + '</span></div>';
    const grades = r.grades && r.grades.length ? r.grades : [{ name: 'Participation & Behavior', grade: r.part, comment: '' }, { name: 'Homework Completion', grade: r.hwc, comment: '' }];
    grades.forEach((g) => { h += '<div class="mi-grade"><span class="tag" style="background:#E6EFFD;color:#1D4E9E">' + esc(g.grade || '-') + '</span><div><div class="mi-gname">' + esc(g.name) + '</div>' + (g.comment ? '<div class="mi-text">' + miRich(g.comment) + '</div>' : '') + '</div></div>'; });
    if (r.remarks && r.remarks !== '-') h += '<div class="mi-text"><b>Remarks</b> ' + miRich(r.remarks) + '</div>';
    if (r.fail) h += '<p class="muted" style="font-size:13px">자세한 코멘트를 불러오지 못했어요. 날짜 옆 새로고침을 눌러 주세요.</p>';
    h += '</div>';
  });
  return h;
}
function miHTML() {
  if (!nativeAlarm()) return '<div class="box"><h3>MI어학원</h3><p>아이폰 앱에서만 볼 수 있어요.</p></div>';
  if (!mi.acc) { miLoadAcc(); return '<p class="muted">불러오는 중…</p>'; }
  if (!mi.acc.has) {
    return '<div class="box"><h3>MI어학원 계정</h3><p>엠아이어학원(평촌캠퍼스) 홈페이지 아이디와 비밀번호를 한 번 넣어 두면, 숙제와 데일리 리포트를 여기서 볼 수 있어요. 비밀번호는 이 아이폰의 키체인에만 저장돼요.</p>' +
      (mi.err ? '<p style="color:#A12A1C">' + esc(mi.err) + '</p>' : '') +
      '<input id="miId" type="text" autocapitalize="none" autocomplete="username" placeholder="아이디" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px">' +
      '<input id="miPass" type="password" autocomplete="current-password" placeholder="비밀번호" style="height:44px;border:1.5px solid #D9D0C4;border-radius:12px;padding:0 12px">' +
      '<button class="btn primary" data-act="miSave">저장하고 불러오기</button></div>';
  }
  if (!mi.busy && !mi.err && miNeedsAuto(mi.view)) setTimeout(() => miLoad(mi.view), 0);
  let h = '<div class="row2"><button class="btn' + (mi.view === 'hw' ? ' cur' : '') + '" data-act="miView" data-v="hw">숙제 (월·금)</button><button class="btn' + (mi.view === 'rep' ? ' cur' : '') + '" data-act="miView" data-v="rep">데일리 리포트</button></div>';
  const at = miStore.at[mi.view];
  h += '<p class="muted" style="font-size:13px;margin:0">' + (mi.busy === mi.view ? '<span class="spin"></span>새 내용을 확인하고 있어요' : at ? '한 번 불러온 내용은 이 폰에 저장돼요. 바뀐 게 있으면 날짜 옆 ↻를 눌러 주세요.' : '') + '</p>';
  if (mi.err) h += '<p style="color:#A12A1C;margin:0">' + esc(mi.err) + '</p>';
  h += mi.view === 'hw' ? miHwHTML() : miRepHTML();
  h += '<button class="btn dashed" style="margin-top:8px" data-act="miRe" data-v="' + mi.view + '"' + (mi.busy ? ' disabled' : '') + '>' + (mi.busy === mi.view ? '<span class="spin"></span>확인하는 중' : mi.view === 'rep' ? '새 리포트 확인' : '숙제 전체 다시 불러오기') + '</button>';
  h += '<p class="muted" style="font-size:13px;margin-top:12px">계정: ' + esc(mi.acc.id || '') + ' · <button class="ghostbtn" style="border:none;background:none;color:#6B5E55;text-decoration:underline;padding:0;font-size:13px" data-act="miForget">계정 지우기</button></p>';
  return h;
}
Object.assign(act, {
  miView: (v) => { mi.view = v === 'rep' ? 'rep' : 'hw'; mi.err = ''; render(); },
  miRe: (v) => miLoad(v),
  miSave: async () => {
    const id = field('miId'); const pass = (document.getElementById('miPass') || {}).value || '';
    if (!id || !pass) { toast('아이디와 비밀번호를 넣어 주세요'); return; }
    try { await window.Capacitor.nativePromise('MiAcademy', 'saveAccount', { id, pass }); } catch (e) { toast(miErrText(e)); return; }
    mi.acc = { has: true, id }; mi.err = ''; miStore.at = {};
    render();
  },
  miForget: async () => {
    if (!confirm('이 아이폰에 저장된 MI어학원 계정과 불러온 숙제·리포트를 지울까요?')) return;
    try { await window.Capacitor.nativePromise('MiAcademy', 'clearAccount', {}); } catch (e) { /* 무시 */ }
    mi.acc = { has: false }; mi.err = ''; miStore = { hw: {}, rep: {}, at: {} }; miSave(); render();
  }
});

document.addEventListener('click', (e) => {
  if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
  if (ui.tip != null) { // 말풍선이 떠 있으면: 다른 곳을 한 번 누르면 닫기
    const st = e.target.closest('[data-act="stopTip"]');
    if (!st || Number(st.dataset.v) === ui.tip) { clearTimeout(tipTimer); ui.tip = null; render(); e.preventDefault(); return; }
  }
  const card = e.target.closest('[data-card]');
  if (card) { ui.sel = card.dataset.card.split('|'); render(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.self && e.target !== el) return; // 창 안쪽을 누른 건 무시
  const fn = act[el.dataset.act]; if (fn) fn(el.dataset.v);
});

/* ---------- 날짜 2초 꾹 누르기 → 부모 탭 (아이 폰 모드) ---------- */
let secret = null;
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('[data-secret]')) return;
  clearTimeout(secret); secret = setTimeout(() => { secret = null; ui.tab = 'parent'; ui.sel = null; render(); if (navigator.vibrate) navigator.vibrate(20); }, 2000);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => document.addEventListener(t, () => { clearTimeout(secret); secret = null; }));

/* ---------- 아이 화면: 옆으로 밀어서 '지금 일정' ↔ '숙제 · 도토리' ---------- */
let swipe = null;
document.addEventListener('touchstart', (e) => {
  if (ui.tab !== 'kid' || ui.form || ui.sel || ui.celebrate || e.touches.length !== 1) { swipe = null; return; }
  const t = e.touches[0]; swipe = { x: t.clientX, y: t.clientY, at: Date.now() };
}, { passive: true });
document.addEventListener('touchend', (e) => {
  const sw = swipe; swipe = null;
  if (!sw || drag || ui.tab !== 'kid') return;
  const t = e.changedTouches[0]; const dx = t.clientX - sw.x; const dy = t.clientY - sw.y;
  if (Date.now() - sw.at > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const order = hasVocab() ? ['now', 'hw', 'words'] : ['now', 'hw'];
  const to = order[Math.max(0, Math.min(order.length - 1, order.indexOf(ui.kidTab) + (dx < 0 ? 1 : -1)))];
  if (!to || to === ui.kidTab) return;
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 350);
  ui.tip = null; ui.slide = dx < 0 ? 'l' : 'r'; act.kidTab(to);
}, { passive: true });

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
if (famCode()) { render(); Promise.race([pull(), new Promise((r) => setTimeout(r, 4000))]).then(() => { rollWeek(); render(); }); } else { rollWeek(); render(); }
// 처음 열 때 기본 일정 파일(앱에 들어 있을 때만)을 불러옵니다.
if (!localStorage.getItem(STORE_KEY)) {
  fetch('default-data.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (d && !localStorage.getItem(STORE_KEY)) { data = normalize(d); data.homework.weekOf = mondayOf(new Date()); save(); render(); }
  }).catch(() => {});
}
setInterval(() => { if (famCode() && !document.hidden) pullAndRender(); }, 15000);
setInterval(() => { if (!document.hidden) loadWeather(); }, 5 * 60000);
loadWeather();
alarmSync(false); watchSendSoon();
setInterval(() => { if (rollWeek()) render(); if (ui.tab === 'kid' && ui.kidTab === 'now' && !ui.sel && !ui.form && !ui.celebrate && !drag) render(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { rollWeek(); loadWeather(); alarmSync(false); if (famCode()) pullAndRender(); } if (!document.hidden && ui.tab === 'kid' && !ui.form) render(); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
