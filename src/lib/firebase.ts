import { initializeApp, getApps, type FirebaseOptions } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase 콘솔 > 프로젝트 설정 > 내 앱(웹 앱)에서 받은 값을 .env 파일에 넣으세요.
// (README.md의 "Firebase 설정" 참고)
const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = getApps()[0] ?? initializeApp(firebaseConfig);
export const db = getFirestore(app);
const auth = getAuth(app);

let authPromise: Promise<unknown> | null = null;
/** 익명 로그인. Firestore 보안 규칙이 로그인한 사용자만 허용하도록 되어 있습니다. */
export function ensureSignedIn() {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  if (!authPromise) {
    authPromise = signInAnonymously(auth).catch((e) => {
      authPromise = null;
      throw e;
    });
  }
  return authPromise;
}
