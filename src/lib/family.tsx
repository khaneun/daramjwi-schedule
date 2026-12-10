import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db, ensureSignedIn, isFirebaseConfigured } from './firebase';

export const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (가장 정확, 권장)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (더 저렴하고 빠름)' },
] as const;
export const DEFAULT_MODEL = CLAUDE_MODELS[0].id;

interface FamilyState {
  ready: boolean;
  familyCode: string | null;
  nickname: string;
  claudeApiKey: string;
  claudeModel: string;
  error: string | null;
  setFamilyCode: (code: string | null) => Promise<void>;
  setNickname: (name: string) => Promise<void>;
  saveClaudeSettings: (apiKey: string, model: string) => Promise<void>;
}

const FamilyContext = createContext<FamilyState | null>(null);

const KEY_CODE = 'familyCode';
const KEY_NICK = 'nickname';

/** 헷갈리는 글자(0/O, 1/I)를 뺀 12자리 가족 코드. 코드를 아는 사람만 데이터에 접근할 수 있으니 길게 만듭니다. */
export function generateFamilyCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

export function normalizeFamilyCode(input: string) {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [familyCode, setCode] = useState<string | null>(null);
  const [nickname, setNick] = useState('');
  const [claudeApiKey, setApiKey] = useState('');
  const [claudeModel, setModel] = useState<string>(DEFAULT_MODEL);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [code, nick] = await Promise.all([
        AsyncStorage.getItem(KEY_CODE),
        AsyncStorage.getItem(KEY_NICK),
      ]);
      setCode(code);
      setNick(nick ?? '');
      setReady(true);
    })();
  }, []);

  // 가족 공용 설정(Claude API 키, 모델)을 실시간으로 받아옵니다.
  useEffect(() => {
    if (!familyCode || !isFirebaseConfigured) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    ensureSignedIn()
      .then(() => {
        if (cancelled) return;
        unsub = onSnapshot(
          doc(db, 'families', familyCode),
          (snap) => {
            const d = snap.data() ?? {};
            setApiKey(typeof d.claudeApiKey === 'string' ? d.claudeApiKey : '');
            setModel(typeof d.claudeModel === 'string' ? d.claudeModel : DEFAULT_MODEL);
            setError(null);
          },
          (e) => setError(e.message),
        );
      })
      .catch((e: Error) => setError(`Firebase 로그인 실패: ${e.message}`));
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [familyCode]);

  const setFamilyCode = useCallback(async (code: string | null) => {
    if (code) {
      await ensureSignedIn();
      // 문서가 없으면 만들고, 있으면 그대로 둡니다(merge).
      await setDoc(doc(db, 'families', code), { lastJoinedAt: serverTimestamp() }, { merge: true });
      await AsyncStorage.setItem(KEY_CODE, code);
    } else {
      await AsyncStorage.removeItem(KEY_CODE);
      setApiKey('');
    }
    setCode(code);
  }, []);

  const setNickname = useCallback(async (name: string) => {
    await AsyncStorage.setItem(KEY_NICK, name);
    setNick(name);
  }, []);

  const saveClaudeSettings = useCallback(
    async (apiKey: string, model: string) => {
      if (!familyCode) throw new Error('먼저 가족 코드를 설정하세요.');
      await ensureSignedIn();
      await setDoc(
        doc(db, 'families', familyCode),
        { claudeApiKey: apiKey.trim(), claudeModel: model, settingsUpdatedAt: serverTimestamp() },
        { merge: true },
      );
    },
    [familyCode],
  );

  const value = useMemo(
    () => ({
      ready,
      familyCode,
      nickname,
      claudeApiKey,
      claudeModel,
      error,
      setFamilyCode,
      setNickname,
      saveClaudeSettings,
    }),
    [ready, familyCode, nickname, claudeApiKey, claudeModel, error, setFamilyCode, setNickname, saveClaudeSettings],
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used inside FamilyProvider');
  return ctx;
}
