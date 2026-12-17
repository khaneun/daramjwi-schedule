# TestFlight에 올릴 앱 버전(MARKETING_VERSION)을 정해요.
# 앱스토어에 이미 출시(승인)된 버전과 같거나 낮으면 애플이 빌드를 받지 않아서("train is closed"),
# 그럴 때는 출시된 가장 높은 버전의 끝자리를 하나 올려요. (예: 1.5가 출시됐으면 1.6)
# 실패해도 빌드는 멈추지 않고 프로젝트에 적힌 버전을 그대로 써요.
import os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
PBX = os.path.join(HERE, '..', 'ios', 'App', 'App.xcodeproj', 'project.pbxproj')
APP_ID = os.environ.get('ASC_APP_ID', '6845015120')
# 이 상태의 버전은 아직 새 빌드를 받을 수 있어요(심사 전/반려)
OPEN = {'PREPARE_FOR_SUBMISSION', 'WAITING_FOR_REVIEW', 'IN_REVIEW', 'DEVELOPER_REJECTED', 'REJECTED',
        'METADATA_REJECTED', 'INVALID_BINARY', 'WAITING_FOR_EXPORT_COMPLIANCE'}

def vt(v):
    return tuple(int(x) for x in re.findall(r'\d+', v))

def bump(v):
    p = list(vt(v)) or [1, 0]
    if len(p) < 2: p.append(0)
    p[-1] += 1
    return '.'.join(map(str, p))

def project_version():
    m = re.search(r'MARKETING_VERSION = ([\d.]+);', open(PBX, encoding='utf-8').read())
    return m.group(1) if m else '1.0'

def closed_versions():
    import jwt, requests
    key = open(os.environ['KEY_PATH']).read()
    now = int(time.time())
    tok = jwt.encode({'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 600, 'aud': 'appstoreconnect-v1'},
                     key, algorithm='ES256', headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'})
    r = requests.get(f'https://api.appstoreconnect.apple.com/v1/apps/{APP_ID}/appStoreVersions',
                     params={'filter[platform]': 'IOS', 'limit': 50, 'fields[appStoreVersions]': 'versionString,appStoreState,appVersionState'},
                     headers={'Authorization': 'Bearer ' + tok}, timeout=60)
    r.raise_for_status()
    out = []
    for d in r.json().get('data', []):
        a = d['attributes']
        st = a.get('appVersionState') or a.get('appStoreState') or ''
        print(f"   앱스토어 버전 {a['versionString']}: {st}", file=sys.stderr)
        if st not in OPEN:
            out.append(a['versionString'])
    return out

cur = project_version()
ver = cur
try:
    closed = closed_versions()
    if closed:
        top = max(closed, key=vt)
        if vt(cur) <= vt(top):
            ver = bump(top)
            print(f'   {cur}은(는) 이미 출시된 {top} 이하라서 {ver}(으)로 올려요.', file=sys.stderr)
except Exception as e:
    print('   버전 확인 실패, 프로젝트 버전을 그대로 써요: ' + str(e)[:300], file=sys.stderr)
print(ver)
