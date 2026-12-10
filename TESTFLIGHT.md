# 아이폰 베타 앱(TestFlight)으로 설치하기 — 윈도우 PC 기준

맥이 없어도 됩니다. 빌드는 Expo(EAS) 클라우드의 맥에서 하고, 결과를 바로 TestFlight에 올립니다.

## 준비물

1. **Apple Developer Program 가입** (연 $99) — https://developer.apple.com/programs/enroll/
   아이폰의 Apple ID로 가입하면 되고, 승인까지 몇 시간~이틀 걸릴 수 있습니다.
2. **Expo 계정** (무료) — https://expo.dev/signup
3. **Node.js 20 이상** — https://nodejs.org
4. **Firebase 설정 완료** — README.md의 "1. Firebase 설정"대로 하고 `.env` 파일을 채워 두세요.
   (`.easignore` 덕분에 `.env`가 클라우드 빌드에 함께 올라가서 앱 안에 들어갑니다.)

## 빌드하고 TestFlight에 올리기 (PowerShell, 이 폴더에서)

```powershell
npm install
npx eas-cli@latest login          # Expo 계정
npx eas-cli@latest init           # 처음 한 번: Expo 프로젝트 만들기 (Y)
npx eas-cli@latest build -p ios --profile production --auto-submit
```

마지막 명령이 물어보는 것들:

- **Log in to your Apple account?** → Y, Apple ID / 비밀번호 / 아이폰에 뜨는 6자리 코드 입력
- **인증서·프로비저닝 프로필 만들기** → 전부 Y (EAS가 자동으로 만들어 줍니다)
- **App Store Connect에 앱 만들기** → Y (번들 ID: `com.khaneun.umppacare`)

빌드 20~30분 + 애플 처리 10~30분 정도 걸립니다. 진행 상황은 https://expo.dev 에서 볼 수 있어요.

## 아이폰에 설치

1. https://appstoreconnect.apple.com → 앱 → **엄빠건강케어** → **TestFlight**
2. **내부 테스팅** 그룹을 만들고 내 Apple ID를 테스터로 추가
3. 아이폰에 **TestFlight** 앱(App Store 무료)을 설치 → 초대 메일 열기 → **설치**

## 형제·자매에게 나눠 주기

- **내부 테스터**(최대 100명): App Store Connect > 사용자 및 액세스에서 가족을 초대한 뒤 TestFlight 내부 그룹에 추가. 심사 없이 바로 설치됩니다.
- **외부 테스터 / 공개 링크**: TestFlight > 외부 테스팅 그룹 → 공개 링크 생성. 첫 빌드는 애플 베타 심사(보통 하루 이내)를 거칩니다.
- TestFlight 빌드는 90일 뒤 만료되니, 그 전에 다시 `build ... --auto-submit` 하면 됩니다.

## 다시 올릴 때 (코드 수정 후)

```powershell
npx eas-cli@latest build -p ios --profile production --auto-submit
```

빌드 번호는 자동으로 올라갑니다.

## 애플 계정 없이 먼저 확인만 해보기 (Expo Go)

```powershell
npm install
npx expo start --tunnel
```

아이폰에 **Expo Go** 앱을 설치하고, 터미널의 QR 코드를 아이폰 기본 카메라로 찍으면 열립니다. PC가 켜져 있는 동안만 동작합니다.
