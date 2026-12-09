# 다람쥐스케줄

아이가 오늘 어디에 가야 하는지와 숙제를 한눈에 보는 웹앱이에요. 아이폰 사파리에서 열고 "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있어요.

- 일정·숙제 데이터는 각 휴대폰 안(브라우저 저장소)에만 저장돼요. 이 저장소에는 개인 정보가 들어 있지 않아요.
- 부모 탭 > 설정·파일에서 일정 파일을 가져오거나 저장할 수 있어요. 
- 앱을 고친 뒤에는 `sw.js`의 `VERSION`을 올려야 휴대폰에 새 버전이 반영돼요.

## 아이폰 앱 (App Store / TestFlight)

웹앱을 Capacitor로 감싼 iOS 앱이 `ios/` 폴더에 있어요. 맥이 없어도 GitHub Actions의 맥에서 빌드해요.

- 커밋할 때마다 서명 없이 빌드가 되는지 확인해요.
- Actions > "iOS 앱 빌드" > Run workflow를 누르면 서명해서 App Store Connect(TestFlight)에 올려요.
- 필요한 Secrets: `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY_BASE64`(.p8 파일을 base64로), `APPLE_TEAM_ID`, `DEFAULT_DATA_JSON`(선택: 넣으면 `default-data.json` 대신 사용).
- 기본 일정은 `default-data.json`이에요. 아이 이름은 넣지 않고, 앱의 부모 탭 > 설정·파일에서 정해요.
- 개인정보 처리방침: `privacy.html`
