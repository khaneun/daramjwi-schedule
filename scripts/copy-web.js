// 웹앱 파일을 앱용 폴더(www)로 복사합니다.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const files = ['index.html', 'app.js', 'style.css', 'manifest.webmanifest', 'acorn-bg.svg', 'squirrel.png', 'fonts', 'sq-walk.png', 'sq-math.png', 'sq-english.png', 'sq-climb.png', 'sq-cheer.png', 'privacy.html', 'default-data.json'];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
files.forEach((f) => fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true }));
fs.readdirSync(path.join(root, 'icons')).forEach((f) => fs.copyFileSync(path.join(root, 'icons', f), path.join(out, 'icons', f)));
// 기본 일정은 default-data.json. DEFAULT_DATA_JSON Secret이 있으면 그걸로 바꿔 넣습니다.
const data = process.env.DEFAULT_DATA_JSON;
if (data && data.trim()) {
  JSON.parse(data); // 모양이 틀리면 여기서 멈춤
  fs.writeFileSync(path.join(out, 'default-data.json'), data);
  console.log('default-data.json 포함');
} else {
  console.log('저장소의 default-data.json 사용');
}
