import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db, ensureSignedIn } from './firebase';
import { useFamily } from './family';
import type { CollectionName, CollectionTypes, ParentId } from './types';

type WithoutId<T> = Omit<T, 'id'>;

function colRef(familyCode: string, parent: ParentId, name: CollectionName) {
  return collection(db, 'families', familyCode, 'parents', parent, name);
}

/** 한 부모의 특정 목록을 실시간으로 구독합니다. 가족 누구든 수정하면 바로 반영됩니다. */
export function useParentCollection<N extends CollectionName>(parent: ParentId, name: N) {
  const { familyCode } = useFamily();
  const [items, setItems] = useState<CollectionTypes[N][]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!familyCode) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    let unsub: (() => void) | undefined;
    let cancelled = false;
    ensureSignedIn()
      .then(() => {
        if (cancelled) return;
        unsub = onSnapshot(
          colRef(familyCode, parent, name),
          (snap) => {
            setItems(snap.docs.map((d) => ({ ...(d.data() as WithoutId<CollectionTypes[N]>), id: d.id }) as CollectionTypes[N]));
            setLoading(false);
            setError(null);
          },
          (e) => {
            setError(e.message);
            setLoading(false);
          },
        );
      })
      .catch((e: Error) => {
        setError(e.message);
        setLoading(false);
      });
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [familyCode, parent, name]);

  return { items, loading, error };
}

export function useParentMutations(parent: ParentId) {
  const { familyCode, nickname } = useFamily();

  function stamp<T extends object>(data: T) {
    return { ...data, updatedBy: nickname || '가족', updatedAt: Date.now() };
  }
  function need() {
    if (!familyCode) throw new Error('설정 탭에서 가족 코드를 먼저 설정하세요.');
    return familyCode;
  }

  return {
    async add<N extends CollectionName>(name: N, data: WithoutId<CollectionTypes[N]>) {
      const code = need();
      await ensureSignedIn();
      await addDoc(colRef(code, parent, name), stamp(data));
    },
    async addMany<N extends CollectionName>(name: N, list: WithoutId<CollectionTypes[N]>[]) {
      const code = need();
      await ensureSignedIn();
      const batch = writeBatch(db);
      for (const data of list) batch.set(doc(colRef(code, parent, name)), stamp(data));
      await batch.commit();
    },
    async update<N extends CollectionName>(name: N, id: string, data: Partial<WithoutId<CollectionTypes[N]>>) {
      const code = need();
      await ensureSignedIn();
      await updateDoc(doc(colRef(code, parent, name), id), stamp(data));
    },
    async remove(name: CollectionName, id: string) {
      const code = need();
      await ensureSignedIn();
      await deleteDoc(doc(colRef(code, parent, name), id));
    },
  };
}
