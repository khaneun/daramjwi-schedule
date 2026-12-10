export type ParentId = 'mom' | 'dad';
export const PARENT_LABEL: Record<ParentId, string> = { mom: '엄마', dad: '아빠' };

export interface Appointment {
  id: string;
  hospital: string; // 병원 이름
  department: string; // 진료과 (안과, 비뇨기과 ...)
  doctor: string;
  dateTime: string; // ISO 문자열
  memo: string;
  // 다녀온 뒤 기록하는 진료 결과
  diagnosis?: string; // 진단 / 진료 내용
  prescription?: string; // 처방 내용 (약, 용법, 다음 진료 안내 등)
  photoIds?: string[]; // 처방전·약봉투·검사지 사진
  updatedBy?: string;
  updatedAt?: number;
}

export interface Medication {
  id: string;
  name: string; // 약 이름
  dosage: string; // 1회 투약량 (예: 1정)
  frequency: string; // 복용 횟수 (예: 하루 3회)
  timing: string; // 복용 시기 (예: 식후 30분)
  days: string; // 처방 일수 (예: 30일)
  purpose: string; // 효능/용도
  hospital: string; // 처방 병원
  department?: string; // 진료과 (안과, 비뇨기과 ...). 예전 데이터에는 없을 수 있음
  startDate: string; // YYYY-MM-DD
  active: boolean; // 현재 복용 중
  source: 'manual' | 'photo';
  memo: string;
  photoIds?: string[];
  updatedBy?: string;
  updatedAt?: number;
}

/** 자주 쓰는 진료과. 목록에 없는 과는 직접 입력할 수 있습니다. */
export const DEPARTMENTS = ['안과', '비뇨기과', '신경외과', '내과', '정형외과', '이비인후과', '피부과', '치과', '가정의학과'];

const DEPT_COLORS = ['#3B6FE0', '#0E9F9A', '#8B5CF6', '#D97706', '#DB2777', '#059669', '#7C3AED', '#0284C7', '#B45309'];
export function departmentColor(dept: string) {
  const i = DEPARTMENTS.indexOf(dept);
  if (i >= 0) return DEPT_COLORS[i % DEPT_COLORS.length];
  let h = 0;
  for (const ch of dept) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return dept ? DEPT_COLORS[h % DEPT_COLORS.length] : '#6B7280';
}

export type Severity = '경미' | '보통' | '심각';
export const SEVERITIES: Severity[] = ['경미', '보통', '심각'];

export interface AdverseDrug {
  id: string;
  name: string; // 약 이름 또는 성분명
  reaction: string; // 나타난 부작용
  severity: Severity;
  notedDate: string; // YYYY-MM-DD
  memo: string;
  photoIds?: string[];
  updatedBy?: string;
  updatedAt?: number;
}

export interface Surgery {
  id: string;
  name: string; // 수술 이름 (예: 백내장 수술(우안))
  date: string; // YYYY-MM-DD 또는 YYYY-MM (정확한 날짜를 모르면 연-월만)
  hospital: string;
  department: string;
  doctor: string;
  anesthesia: string; // 마취 (전신/부분/국소)
  memo: string; // 경과, 주의사항, 합병증 등
  photoIds?: string[];
  updatedBy?: string;
  updatedAt?: number;
}

export type CollectionName = 'appointments' | 'medications' | 'adverseDrugs' | 'surgeries';
export interface CollectionTypes {
  appointments: Appointment;
  medications: Medication;
  adverseDrugs: AdverseDrug;
  surgeries: Surgery;
}

/** 기록 하나에 붙일 수 있는 사진 수 */
export const MAX_PHOTOS = 10;
