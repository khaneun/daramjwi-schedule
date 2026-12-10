import { Alert } from 'react-native';
import type { AdverseDrug } from './types';

/** 약 이름 비교용: 공백, 괄호 내용, 함량(5mg 등), 제형(정/캡슐 등) 제거 */
export function normalizeDrugName(name: string) {
  return name
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[\d.]+\s*(mg|mcg|μg|g|ml|밀리그램|그램)/gi, '')
    .replace(/(서방정|장용정|필름코팅정|연질캡슐|캡슐|정|시럽|액|산)$/g, '')
    .replace(/[\s\-_.,/]/g, '');
}

/** 복용약 이름이 부작용 목록에 있는 약과 겹치는지 확인 */
export function findAdverseMatch(name: string, adverse: AdverseDrug[]) {
  const n = normalizeDrugName(name);
  if (n.length < 2) return undefined;
  return adverse.find((a) => {
    const m = normalizeDrugName(a.name);
    return m.length >= 2 && (n.includes(m) || m.includes(n));
  });
}

export function confirm(title: string, message: string, okLabel = '삭제') {
  return new Promise<boolean>((resolve) =>
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function showError(e: unknown) {
  Alert.alert('오류', e instanceof Error ? e.message : String(e));
}

export function dDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((a - b) / 86400000);
  if (diff === 0) return '오늘';
  return diff > 0 ? `D-${diff}` : `${-diff}일 전`;
}
