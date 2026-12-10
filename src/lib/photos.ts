import { addDoc, collection, deleteDoc, doc, getDoc } from 'firebase/firestore';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';
import { db, ensureSignedIn } from './firebase';
import { useFamily } from './family';

/**
 * 사진은 Firebase Storage(유료 요금제 필요) 대신 Firestore 문서에 작은 JPEG로 저장합니다.
 * 긴 변 1280px, 압축 후 보통 100~250KB라서 문서 한도(1MB) 안에 들어갑니다.
 */
const MAX_BYTES = 700_000;
const cache = new Map<string, string>(); // id → data URI

export async function compressPhoto(uri: string, width: number, height: number) {
  const long = Math.max(width, height);
  const resize = long > 1280 ? [{ resize: width >= height ? { width: 1280 } : { height: 1280 } }] : [];
  for (const compress of [0.6, 0.45, 0.3]) {
    const img = await manipulateAsync(uri, resize, { compress, format: SaveFormat.JPEG, base64: true });
    if (img.base64 && img.base64.length * 0.75 < MAX_BYTES) return img.base64;
  }
  throw new Error('사진이 너무 커서 저장할 수 없어요.');
}

function photosCol(familyCode: string) {
  return collection(db, 'families', familyCode, 'photos');
}

export function usePhotoActions() {
  const { familyCode, nickname } = useFamily();
  return {
    async upload(base64: string) {
      if (!familyCode) throw new Error('설정 탭에서 가족 코드를 먼저 설정하세요.');
      await ensureSignedIn();
      const ref = await addDoc(photosCol(familyCode), { data: base64, createdAt: Date.now(), createdBy: nickname || '가족' });
      cache.set(ref.id, `data:image/jpeg;base64,${base64}`);
      return ref.id;
    },
    async remove(id: string) {
      if (!familyCode) return;
      await ensureSignedIn();
      await deleteDoc(doc(photosCol(familyCode), id));
      cache.delete(id);
    },
  };
}

/** 사진 한 장을 불러옵니다 (한 번 받은 사진은 앱이 켜져 있는 동안 기억). */
export function usePhoto(id: string) {
  const { familyCode } = useFamily();
  const [uri, setUri] = useState<string | null>(cache.get(id) ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (uri || !familyCode) return;
    let cancelled = false;
    ensureSignedIn()
      .then(() => getDoc(doc(photosCol(familyCode), id)))
      .then((snap) => {
        const data = snap.data()?.data;
        if (cancelled) return;
        if (typeof data === 'string') {
          const u = `data:image/jpeg;base64,${data}`;
          cache.set(id, u);
          setUri(u);
        } else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [id, familyCode, uri]);
  return { uri, failed };
}
