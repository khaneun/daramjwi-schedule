// 웹앱 파일을 앱용 폴더(www)로 복사합니다.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const files = ['index.html', 'app.js', 'style.css', 'manifest.webmanifest', 'acorn-bg.svg', 'acorn.png', 'squirrel.png', 'fonts', 'sq-walk.png', 'sq-math.png', 'sq-english.png', 'sq-climb.png', 'sq-cheer.png', 'sq-art.png', 'sq-piano.png', 'sq-play.png', 'sq-tv.png', 'sq-beach.png', 'sq-eat.png', 'sq-happy.png', 'sq-read.png', 'sq-sleep.png', 'sq-swim.png', 'sq-school.png', 'sq-home.png', 'privacy.html', 'default-data.json'];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
files.forEach((f) => fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true }));
fs.readdirSync(path.join(root, 'icons')).forEach((f) => fs.copyFileSync(path.join(root, 'icons', f), path.join(out, 'icons', f)));
// 기본 일정은 저장소의 default-data.json(예시 값)을 그대로 씁니다.
