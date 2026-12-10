# 엄빠건강케어

엄마·아빠의 병원 예약, 복용 약, 부작용 약을 형제·자매가 함께 보고 고치는 앱입니다.
안드로이드와 아이폰 모두에서 돌아갑니다 (Expo / React Native + Firebase Firestore).

## 기능

- **탭 3개**: 엄마 / 아빠 / 설정. 엄마·아빠 화면 안에 달력 · 병원별 · 복용약 · 부작용 · 수술 다섯 칸
- **달력**: 다녀온 진료와 예약이 날짜에 진료과 색으로 표시됩니다. 날짜를 눌러 그날 일정 확인·추가. 새 예약은 휴대폰 기본 달력에도 넣을 수 있음(하루 전·2시간 전 알림)
- **진료 기록**: 병원, 진료과, 일시, 담당의, 메모 + 다녀온 뒤 진단·처방 내용·처방전/약봉투/검사지 사진
- **병원별 이력**: 병원마다 진료 이력(타임라인), 그 병원에서 받은 약, 수술 기록을 모아 보기
- **복용 약**: 처방 병원·진료과 표시, 진료과별 필터, 복용 중/전체, 사진
- **부작용 약**: 증상, 심한 정도, 사진. 같은 이름의 약이 복용 약에 들어오면 경고
- **수술 이력**: 수술명, 날짜(연도만도 가능), 병원, 집도의, 마취, 경과, 사진
- **사진**: 기록 하나에 최대 10장. 폰에서 1280px로 줄여 Firestore에 저장(Storage 유료 요금제 불필요)
- **가족 공유**: 가족 코드 하나로 형제·자매가 실시간 공유, 마지막 수정자 표시
- **약봉투 사진 인식(Claude)**: 코드는 들어 있지만 꺼져 있음. `src/lib/features.ts`의 `PHOTO_SCAN_ENABLED`를 `true`로 바꾸고 다시 빌드하면 켜집니다.

## Firebase (이미 만들어 둠)

- 프로젝트: `umppa-care` (Spark 무료 요금제, Firestore 서울 리전, 익명 로그인 켜짐, `firestore.rules` 게시됨)
- 앱 설정값은 `.env`에 들어 있습니다.

## 1. Firebase 설정 (처음 한 번, 약 10분)

1. https://console.firebase.google.com 에서 **프로젝트 추가** (이름 예: umppa-care). Google 애널리틱스는 꺼도 됩니다.
2. 왼쪽 메뉴 **빌드 > Firestore Database > 데이터베이스 만들기**
   - 위치: `asia-northeast3 (서울)` 권장
   - "프로덕션 모드"로 시작
3. Firestore의 **규칙** 탭에서 이 폴더의 `firestore.rules` 내용을 붙여 넣고 **게시**
4. **빌드 > Authentication > 시작하기 > 로그인 방법 > 익명** 을 **사용 설정**
5. **프로젝트 설정(톱니바퀴) > 일반 > 내 앱 > 웹(</>) 앱 추가** → 나오는 `firebaseConfig` 값을 복사
6. 이 폴더에서 `.env.example`을 `.env`로 복사하고 값을 채웁니다.

```
EXPO_PUBLIC_FIREBASE_API_KEY=AIza...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=umppa-care.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=umppa-care
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=umppa-care.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1234567890
EXPO_PUBLIC_FIREBASE_APP_ID=1:1234567890:web:abcdef
```

> 무료 Spark 요금제로 충분합니다. 사진은 Claude에 보내 분석만 하고 저장하지 않으므로 Firebase Storage(유료)는 쓰지 않습니다.

## 2. 내 폰에서 바로 실행해 보기 (개발 모드)

필요한 것: Node.js 20 이상, 휴대폰에 **Expo Go** 앱 (Play 스토어 / App Store)

```bash
npm install
npx expo start
```

터미널에 나오는 QR 코드를 안드로이드는 Expo Go로, 아이폰은 기본 카메라로 찍으면 앱이 열립니다.
(Expo Go 버전이 이 프로젝트의 Expo SDK 58과 맞지 않으면 아래 3번의 설치 파일 방식을 쓰세요.)

## 3. 가족 폰에 설치하기 (EAS 빌드)

```bash
npm install -g eas-cli
eas login            # 무료 Expo 계정
eas init             # 프로젝트 연결 (처음 한 번)
eas env:create       # 또는 expo.dev 웹에서 .env 의 EXPO_PUBLIC_ 값 6개를 프로젝트 환경변수로 등록
```

- **안드로이드**: `eas build -p android --profile preview` → 완료되면 나오는 링크에서 APK를 받아 가족에게 보내 설치 (출처를 알 수 없는 앱 설치 허용 필요)
- **아이폰**: 애플 개발자 계정(연 $99)이 필요합니다. `eas build -p ios --profile preview` 후 기기 등록 방식, 또는 `--profile production` + `eas submit`으로 TestFlight 배포. 계정이 없다면 아이폰 가족은 2번의 Expo Go 방식을 쓰는 방법도 있습니다.

## 4. 앱 첫 설정

1. 설정 탭 > **내 이름** 입력 (예: 기훈)
2. 한 사람만 **새 가족 만들기** → 코드(예: `K7QM-2XPA-9RTD`)가 나오면 **코드 보내기**로 가족 단톡방에 공유
3. 나머지 가족은 설정 탭 > **받은 가족 코드** 입력 > **코드로 참여하기**
4. 한 사람이 **Claude API 키**를 입력하고 저장하면 가족 모두에게 적용됩니다.
   - 키 발급: https://console.anthropic.com → API Keys
   - 모델: 기본 **Claude Opus 5.5**(가장 정확). 비용을 줄이려면 **Sonnet 5.5**로 바꿀 수 있습니다.
   - 약봉투 한 장 분석 비용은 대략 몇십 원 수준입니다(사진 크기·약 개수에 따라 다름).

## 보안 안내 (꼭 읽어 주세요)

요청하신 대로 Claude API 키를 설정에 넣어 가족이 함께 쓰도록 만들었습니다. 이 방식은 간편하지만 위험이 있습니다.

- 키가 Firestore의 가족 문서에 저장되고 앱이 직접 Claude를 호출하므로, **가족 코드를 아는 사람은 키를 꺼내 볼 수 있습니다.**
- 그래서: 가족 코드를 가족 밖에 공유하지 말고, **Anthropic 콘솔 > Limits에서 월 사용 한도**를 낮게(예: $10) 걸어 두세요. 키가 새면 콘솔에서 바로 폐기하고 새 키를 넣으면 됩니다.

더 안전하게 하려면 **Firebase Cloud Functions 프록시**로 바꾸는 것을 권합니다. 키를 서버(Functions 비밀값)에만 두고, 앱은 함수에 사진만 보내는 구조라 키가 기기나 DB에 남지 않습니다. 단, Cloud Functions는 Firebase **Blaze(종량제) 요금제**가 필요합니다(이 정도 사용량이면 사실상 무료 범위). 원하시면 이 구조로 바꿔 드릴 수 있어요.

## 데이터 구조 (Firestore)

```
families/{가족코드}                    claudeApiKey, claudeModel
  parents/{mom|dad}/appointments/{id}  병원 예약
  parents/{mom|dad}/medications/{id}   복용 약
  parents/{mom|dad}/adverseDrugs/{id}  부작용 약
```

## 폴더 구성

```
src/app/_layout.tsx        탭 3개 (엄마/아빠/설정)
src/app/index.tsx, dad.tsx 엄마·아빠 화면
src/app/settings.tsx       설정 (이름, 가족 코드, Claude API 키)
src/components/            예약·약·부작용 화면과 공용 UI
src/lib/claude.ts          약봉투 사진 → Claude 구조화 추출
src/lib/firebase.ts        Firebase 초기화, 익명 로그인
src/lib/family.tsx         가족 코드·공용 설정
src/lib/data.ts            Firestore 실시간 구독·저장
firestore.rules            Firestore 보안 규칙
```

## 다음에 추가하면 좋은 것

- 병원 예약 전날 알림 (expo-notifications)
- 복용 시간 알림
- 약봉투 원본 사진 보관 (Firebase Storage, Blaze 요금제 필요)
