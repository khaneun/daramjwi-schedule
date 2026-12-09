// 웹앱 파일을 앱용 폴더(www)로 복사합니다.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const files = ['index.html', 'app.js', 'style.css', 'manifest.webmanifest', 'acorn-bg.svg', 'privacy.html'];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
files.forEach((f) => fs.copyFileSync(path.join(root, f), path.join(out, f)));
fs.readdirSync(path.join(root, 'icons')).forEach((f) => fs.copyFileSync(path.join(root, 'icons', f), path.join(out, 'icons', f)));
// 기본 일정 파일: 공개 저장소에는 넣지 않고, 빌드할 때만 넣습니다.
const data = process.env.DEFAULT_DATA_JSON;
if (data && data.trim()) {
  JSON.parse(data); // 모양이 틀리면 여기서 멈춤
  fs.writeFileSync(path.join(out, 'default-data.json'), data);
  console.log('default-data.json 포함');
} else {
  console.log('기본 일정 없이 빌드');
}
