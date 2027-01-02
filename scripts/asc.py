# App Store Connect API로 앱스토어 심사 정보를 채우고(그리고 원하면) 심사에 제출해요.
# GitHub Actions(appstore.yml)에서 돌아가요. 연락처 같은 개인 정보는 로그에 찍지 않아요.
import hashlib, json, os, sys, time
import jwt, requests

APP_ID = os.environ.get('ASC_APP_ID', '6845015120')
BASE = 'https://api.appstoreconnect.apple.com'
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'appstore')
L = json.load(open(os.path.join(SHOTS, 'listing.json'), encoding='utf-8'))
SUBMIT = os.environ.get('SUBMIT') == 'true'
import re
_pbx = open(os.path.join(HERE, '..', 'ios', 'App', 'App.xcodeproj', 'project.pbxproj'), encoding='utf-8').read()
VERSION = os.environ.get('APP_VERSION') or (re.search(r'MARKETING_VERSION = ([\d.]+);', _pbx) or [None, '1.0'])[1]
problems = []

def token():
    key = open(os.environ['KEY_PATH']).read()
    now = int(time.time())
    return jwt.encode({'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 1100, 'aud': 'appstoreconnect-v1'},
                      key, algorithm='ES256', headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'})

TOK = token()

def call(method, path, body=None, ok=(200, 201, 204), quiet=False):
    r = requests.request(method, BASE + path, json=body, headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': 'application/json'}, timeout=60)
    if r.status_code not in ok:
        msg = f'{method} {path.split("?")[0]} -> {r.status_code}'
        try:
            errs = r.json().get('errors', [])
            msg += ' | ' + ' / '.join((e.get('code', '') + ': ' + e.get('detail', '') + ' ' + json.dumps(e.get('source', {}))) for e in errs)
        except Exception:
            msg += ' | ' + r.text[:300]
        if not quiet:
            print('  !! ' + msg)
        raise RuntimeError(msg)
    return r.json() if r.text else {}

def step(name, fn):
    print('== ' + name)
    try:
        fn()
        print('   ok')
    except Exception as e:
        problems.append(name + ': ' + str(e)[:400])
        print('   실패: ' + str(e)[:400])

app = call('GET', f'/v1/apps/{APP_ID}')['data']
LOCALE = app['attributes'].get('primaryLocale') or 'ko'
print('앱:', app['attributes'].get('name'), '/ 기본 언어:', LOCALE)

# ---- 상태만 보기(아무것도 바꾸지 않아요)
if os.environ.get('STATUS_ONLY') == 'true':
    for v in call('GET', f'/v1/apps/{APP_ID}/appStoreVersions?filter[platform]=IOS&limit=5&include=build')['data']:
        a = v['attributes']
        print('버전:', a['versionString'], a.get('appStoreState'), '/', a.get('appVersionState'), '/ 만든 날:', a.get('createdDate'))
    for r in call('GET', f'/v1/reviewSubmissions?filter[app]={APP_ID}&limit=5')['data']:
        a = r['attributes']
        print('심사 제출:', a.get('state'), '/ 제출:', a.get('submittedDate'))
    for b in call('GET', f'/v1/builds?filter[app]={APP_ID}&sort=-uploadedDate&limit=4')['data']:
        d = call('GET', f"/v1/builds/{b['id']}/buildBetaDetail")['data']['attributes']
        print('빌드:', b['attributes']['version'], b['attributes']['processingState'], '/ 내부:', d.get('internalBuildState'), '/ 외부:', d.get('externalBuildState'))
    for g in call('GET', f'/v1/betaGroups?filter[app]={APP_ID}&limit=10')['data']:
        bs = call('GET', f"/v1/betaGroups/{g['id']}/builds?limit=200&fields[builds]=version")['data']
        print('그룹:', g['attributes'].get('name'), '/ 내부:', g['attributes'].get('isInternalGroup'), '/ 모든 빌드:', g['attributes'].get('hasAccessToAllBuilds'), '/ 빌드:', sorted(int(b['attributes']['version']) for b in bs)[-4:])
    raise SystemExit(0)

# ---- 고칠 수 있는 버전 찾기(없으면 VERSION으로 새로 만들기)
vers = call('GET', f'/v1/apps/{APP_ID}/appStoreVersions?filter[platform]=IOS&limit=20')['data']
editable = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY', 'READY_FOR_REVIEW', 'WAITING_FOR_REVIEW')
ver = next((v for v in vers if (v['attributes'].get('appStoreState') or v['attributes'].get('appVersionState')) in editable), None)
if not ver:
    ver = call('POST', '/v1/appStoreVersions', {'data': {'type': 'appStoreVersions', 'attributes': {'platform': 'IOS', 'versionString': VERSION},
               'relationships': {'app': {'data': {'type': 'apps', 'id': APP_ID}}}}})['data']
VID = ver['id']
state = ver['attributes'].get('appStoreState') or ver['attributes'].get('appVersionState')
print('버전:', ver['attributes']['versionString'], state)
if state in ('READY_FOR_REVIEW', 'WAITING_FOR_REVIEW', 'IN_REVIEW') and SUBMIT:
    print('이미 심사 대기/진행 중이에요.')

def version_attrs():
    call('PATCH', f'/v1/appStoreVersions/{VID}', {'data': {'type': 'appStoreVersions', 'id': VID, 'attributes': {'copyright': L['copyright'], 'releaseType': 'AFTER_APPROVAL'}}})
step('버전 정보(저작권, 승인 후 자동 출시)', version_attrs)

def content_rights():
    call('PATCH', f'/v1/apps/{APP_ID}', {'data': {'type': 'apps', 'id': APP_ID, 'attributes': {'contentRightsDeclaration': 'USES_THIRD_PARTY_CONTENT'}}})
step('콘텐츠 권한', content_rights)

LOC = {}
def localization():
    locs = call('GET', f'/v1/appStoreVersions/{VID}/appStoreVersionLocalizations')['data']
    loc = next((x for x in locs if x['attributes']['locale'] == LOCALE), None)
    attrs = {'description': L['description'], 'keywords': L['keywords'], 'promotionalText': L['promotionalText'], 'supportUrl': L['supportUrl']}
    if L.get('whatsNew') and ver['attributes']['versionString'] != '1.0':
        attrs['whatsNew'] = L['whatsNew']
    if not loc:
        loc = call('POST', '/v1/appStoreVersionLocalizations', {'data': {'type': 'appStoreVersionLocalizations', 'attributes': dict(attrs, locale=LOCALE),
                   'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': VID}}}}})['data']
    else:
        LOC['id'] = loc['id']
        call('PATCH', f'/v1/appStoreVersionLocalizations/{loc["id"]}', {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id'], 'attributes': attrs}})
    LOC['id'] = loc['id']
step('설명·키워드·프로모션 텍스트·지원 URL', localization)

INFO = {}
def app_info():
    infos = call('GET', f'/v1/apps/{APP_ID}/appInfos')['data']
    info = next((i for i in infos if (i['attributes'].get('appStoreState') or i['attributes'].get('state')) not in ('READY_FOR_SALE', 'READY_FOR_DISTRIBUTION', 'REPLACED_WITH_NEW_INFO')), infos[0])
    INFO['id'] = info['id']
    call('PATCH', f'/v1/appInfos/{info["id"]}', {'data': {'type': 'appInfos', 'id': info['id'], 'relationships': {
        'primaryCategory': {'data': {'type': 'appCategories', 'id': 'PRODUCTIVITY'}},
        'secondaryCategory': {'data': {'type': 'appCategories', 'id': 'EDUCATION'}}}}})
step('카테고리(생산성, 교육)', app_info)

def info_loc():
    locs = call('GET', f'/v1/appInfos/{INFO["id"]}/appInfoLocalizations')['data']
    loc = next((x for x in locs if x['attributes']['locale'] == LOCALE), locs[0])
    call('PATCH', f'/v1/appInfoLocalizations/{loc["id"]}', {'data': {'type': 'appInfoLocalizations', 'id': loc['id'],
         'attributes': {'privacyPolicyUrl': L['privacyPolicyUrl'], 'subtitle': L['subtitle']}}})
step('개인정보 처리방침 URL·부제', info_loc)

def age():
    a = call('GET', f'/v1/appInfos/{INFO["id"]}/ageRatingDeclaration')['data']
    attrs = {}
    for k, v in a['attributes'].items():
        if k in ('kidsAgeBand', 'ageRatingOverride', 'ageRatingOverrideV2', 'koreaAgeRatingOverride', 'developerAgeRatingInfoUrl', 'gracRatingClassificationNumber'):
            continue
        LEVELS = ('alcoholTobaccoOrDrugUseOrReferences', 'contests', 'gamblingSimulated', 'gunsOrOtherWeapons', 'horrorOrFearThemes', 'matureOrSuggestiveThemes',
                  'medicalOrTreatmentInformation', 'profanityOrCrudeHumor', 'sexualContentGraphicAndNudity', 'sexualContentOrNudity',
                  'violenceCartoonOrFantasy', 'violenceRealistic', 'violenceRealisticProlongedGraphicOrSadistic')
        attrs[k] = 'NONE' if k in LEVELS else False
    print('   연령 등급 질문:', ', '.join(sorted(attrs)))
    call('PATCH', f'/v1/ageRatingDeclarations/{a["id"]}', {'data': {'type': 'ageRatingDeclarations', 'id': a['id'], 'attributes': attrs}})
step('연령 등급(모두 없음 → 4+)', age)

def price():
    try:
        call('GET', f'/v1/apps/{APP_ID}/appPriceSchedule', quiet=True)
        sched = True
    except Exception:
        sched = False
    pts = call('GET', f'/v1/apps/{APP_ID}/appPricePoints?filter[territory]=KOR&limit=200')['data']
    free = next(p for p in pts if float(p['attributes']['customerPrice']) == 0)
    call('POST', '/v1/appPriceSchedules', {'data': {'type': 'appPriceSchedules', 'relationships': {
        'app': {'data': {'type': 'apps', 'id': APP_ID}},
        'baseTerritory': {'data': {'type': 'territories', 'id': 'KOR'}},
        'manualPrices': {'data': [{'type': 'appPrices', 'id': '${p0}'}]}}},
        'included': [{'type': 'appPrices', 'id': '${p0}', 'attributes': {'startDate': None},
                      'relationships': {'appPricePoint': {'data': {'type': 'appPricePoints', 'id': free['id']}}}}]})
step('가격(무료)', price)

def availability():
    try:
        call('GET', f'/v1/apps/{APP_ID}/appAvailabilityV2', quiet=True)
        print('   이미 판매 국가가 있어요')
        return
    except Exception:
        pass
    terr = []
    url = '/v1/territories?limit=200'
    while url:
        r = call('GET', url)
        terr += [t['id'] for t in r['data']]
        nxt = r.get('links', {}).get('next')
        url = nxt.replace(BASE, '') if nxt else None
    print('   국가 수:', len(terr))
    call('POST', '/v2/appAvailabilities', {'data': {'type': 'appAvailabilities', 'attributes': {'availableInNewTerritories': False},
        'relationships': {'app': {'data': {'type': 'apps', 'id': APP_ID}},
                          'territoryAvailabilities': {'data': [{'type': 'territoryAvailabilities', 'id': '${' + t + '}'} for t in terr]}}},
        'included': [{'type': 'territoryAvailabilities', 'id': '${' + t + '}', 'attributes': {'available': t == 'KOR'},
                      'relationships': {'territory': {'data': {'type': 'territories', 'id': t}}}} for t in terr]})
step('판매 국가(대한민국)', availability)

def screenshots():
    sets = call('GET', f'/v1/appStoreVersionLocalizations/{LOC["id"]}/appScreenshotSets')['data']
    s = next((x for x in sets if x['attributes']['screenshotDisplayType'] == 'APP_IPHONE_67'), None)
    if not s:
        s = call('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': 'APP_IPHONE_67'},
                 'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': LOC['id']}}}}})['data']
    for old in call('GET', f'/v1/appScreenshotSets/{s["id"]}/appScreenshots')['data']:
        call('DELETE', f'/v1/appScreenshots/{old["id"]}')
    for name in L['screenshots']:
        data = open(os.path.join(SHOTS, name), 'rb').read()
        sc = call('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots', 'attributes': {'fileName': name, 'fileSize': len(data)},
                  'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': s['id']}}}}})['data']
        for op in sc['attributes']['uploadOperations']:
            part = data[op['offset']:op['offset'] + op['length']]
            h = {x['name']: x['value'] for x in op.get('requestHeaders', [])}
            r = requests.request(op['method'], op['url'], data=part, headers=h, timeout=120)
            r.raise_for_status()
        call('PATCH', f'/v1/appScreenshots/{sc["id"]}', {'data': {'type': 'appScreenshots', 'id': sc['id'],
             'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(data).hexdigest()}}})
        print('   올림:', name)
step('스크린샷(6.9인치)', screenshots)

def review():
    attrs = {'demoAccountRequired': False, 'notes': L['reviewNotes']}
    for k, env in (('contactFirstName', 'REVIEW_FIRST_NAME'), ('contactLastName', 'REVIEW_LAST_NAME'), ('contactPhone', 'REVIEW_PHONE'), ('contactEmail', 'REVIEW_EMAIL')):
        if os.environ.get(env):
            attrs[k] = os.environ[env]
    print('   연락처 칸:', ', '.join(k for k in attrs if k.startswith('contact')) or '없음')
    try:
        d = call('GET', f'/v1/appStoreVersions/{VID}/appStoreReviewDetail', quiet=True).get('data')
    except Exception:
        d = None
    if d:
        call('PATCH', f'/v1/appStoreReviewDetails/{d["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': d['id'], 'attributes': attrs}})
    else:
        call('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails', 'attributes': attrs,
             'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': VID}}}}})
step('심사 정보(메모, 연락처)', review)

def build():
    bs = call('GET', f'/v1/builds?filter[app]={APP_ID}&sort=-uploadedDate&limit=5&fields[builds]=version,processingState,uploadedDate')['data']
    good = [b for b in bs if b['attributes']['processingState'] == 'VALID']
    print('   최근 빌드:', ', '.join(b['attributes']['version'] + '(' + b['attributes']['processingState'] + ')' for b in bs))
    if not good:
        raise RuntimeError('처리 끝난 빌드가 아직 없어요')
    want = os.environ.get('BUILD_NUMBER')
    b = next((x for x in good if x['attributes']['version'] == want), None) if want else good[0]
    if not b:
        raise RuntimeError(f'빌드 {want}가 아직 처리 중이거나 없어요')
    call('PATCH', f'/v1/appStoreVersions/{VID}/relationships/build', {'data': {'type': 'builds', 'id': b['id']}})
    print('   고른 빌드:', b['attributes']['version'])
step('빌드 고르기', build)

if SUBMIT:
    def submit():
        subs = call('GET', f'/v1/reviewSubmissions?filter[app]={APP_ID}&filter[platform]=IOS&limit=10')['data']
        sub = next((s for s in subs if s['attributes']['state'] in ('READY_FOR_REVIEW',)), None)
        if not sub:
            sub = call('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'},
                       'relationships': {'app': {'data': {'type': 'apps', 'id': APP_ID}}}}})['data']
        items = call('GET', f'/v1/reviewSubmissions/{sub["id"]}/items')['data']
        if not items:
            call('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {
                'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': sub['id']}},
                'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': VID}}}}})
        call('PATCH', f'/v1/reviewSubmissions/{sub["id"]}', {'data': {'type': 'reviewSubmissions', 'id': sub['id'], 'attributes': {'submitted': True}}})
        print('   심사에 제출했어요!')
    step('심사 제출', submit)

print()
if problems:
    print('### 안 된 것 ###')
    for p in problems:
        print(' - ' + p)
    sys.exit(1)
print('### 모두 완료 ###')
