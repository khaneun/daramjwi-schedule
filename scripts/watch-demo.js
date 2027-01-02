// 미리보기 그림용 예시 일정을 지금 시각에 맞춰 만들어요: node scripts/watch-demo.js <out|moving|gap|done>
const d = new Date(); const now = Math.floor((d.getHours() * 60 + d.getMinutes()) / 5) * 5;
const t = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const A = (s, e, place, icon) => ({ start: t(now + s), end: t(now + e), place, icon, type: 'academy' });
const items = {
  out: [A(-40, 50, '영어학원', '🔤'), A(60, 120, '태권도', '🥋')],
  moving: [A(-70, -5, '영어학원', '🔤'), A(9, 70, '태권도', '🥋')],
  gap: [A(-90, -20, '영어학원', '🔤'), A(40, 100, '피아노학원', '🎹')],
  done: [A(-90, -20, '영어학원', '🔤')]
}[process.argv[2]];
const week = {}; ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((k) => { week[k] = items; });
process.stdout.write(JSON.stringify({ updatedAt: 1, data: { schedule: { week }, settings: { kidName: '도토리' } } }));
