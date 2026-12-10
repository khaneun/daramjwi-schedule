import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import { useParentMutations } from '../lib/data';
import { usePhotoActions } from '../lib/photos';
import { DEPARTMENTS, departmentColor, PARENT_LABEL, type Appointment, type ParentId } from '../lib/types';
import { confirm, dDay, showError } from '../lib/util';
import { CalendarView } from './CalendarView';
import { DateField, formatDateTime, toYmd } from './DateField';
import { FormModal } from './FormModal';
import { PhotoStrip } from './PhotoStrip';
import { Badge, Button, C, Card, ChipPicker, Empty, Field, styles } from './ui';

type Draft = Omit<Appointment, 'id'>;
const blankOn = (ymd: string): Draft => {
  const d = new Date(`${ymd}T10:00:00`);
  return { hospital: '', department: '', doctor: '', dateTime: d.toISOString(), memo: '', diagnosis: '', prescription: '', photoIds: [] };
};

export const isPast = (a: Appointment) => new Date(a.dateTime) < new Date();

/** 진료 카드 (달력 아래 목록, 병원별 이력에서 같이 씀) */
export function VisitCard({ a, color, onPress }: { a: Appointment; color: string; onPress?: () => void }) {
  const past = isPast(a);
  const photos = a.photoIds?.length ?? 0;
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Badge text={past ? '다녀옴' : dDay(a.dateTime)} color={past ? C.sub : color} />
        {!!a.department && <Badge text={a.department} color={departmentColor(a.department)} />}
        <Text style={[styles.title, { flex: 1, fontSize: 16 }]} numberOfLines={1}>
          {a.hospital}
        </Text>
      </View>
      <Text style={[styles.sub, { color: C.text, fontSize: 15 }]}>{formatDateTime(a.dateTime)}</Text>
      {!!a.doctor && <Text style={styles.sub}>담당: {a.doctor}</Text>}
      {!!a.diagnosis && (
        <Text style={styles.sub} numberOfLines={2}>
          🩺 {a.diagnosis}
        </Text>
      )}
      {!!a.prescription && (
        <Text style={styles.sub} numberOfLines={2}>
          💊 {a.prescription}
        </Text>
      )}
      {!!a.memo && (
        <Text style={styles.sub} numberOfLines={2}>
          📝 {a.memo}
        </Text>
      )}
      {(photos > 0 || !!a.updatedBy) && (
        <Text style={[styles.sub, { fontSize: 12 }]}>
          {[photos > 0 && `📷 사진 ${photos}장`, a.updatedBy && `마지막 수정: ${a.updatedBy}`].filter(Boolean).join('  ·  ')}
        </Text>
      )}
    </Card>
  );
}

async function addToPhoneCalendar(parent: ParentId, a: Draft) {
  try {
    const start = new Date(a.dateTime);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const title = `${PARENT_LABEL[parent]} ${a.department || ''} 진료${a.hospital ? ` (${a.hospital})` : ''}`.replace(/\s+/g, ' ').trim();
    await createEventInCalendarAsync({
      title,
      startDate: start,
      endDate: end,
      location: a.hospital,
      notes: [a.doctor && `담당: ${a.doctor}`, a.memo].filter(Boolean).join('\n'),
      alarms: [{ relativeOffset: -24 * 60 }, { relativeOffset: -120 }],
    });
  } catch (e) {
    showError(e);
  }
}

export function ScheduleSection({ parent, items, color }: { parent: ParentId; items: Appointment[]; color: string }) {
  const m = useParentMutations(parent);
  const photos = usePhotoActions();
  const [day, setDay] = useState(() => toYmd(new Date()));
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(() => [...items].sort((a, b) => a.dateTime.localeCompare(b.dateTime)), [items]);
  const ofDay = sorted.filter((a) => toYmd(new Date(a.dateTime)) === day);
  const upcoming = sorted.filter((a) => !isPast(a)).slice(0, 5);
  const knownHospitals = useMemo(() => [...new Set(items.map((x) => x.hospital.trim()).filter(Boolean))].slice(0, 8), [items]);

  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));
  const open = (a: Appointment) => setEditing({ id: a.id, draft: { diagnosis: '', prescription: '', photoIds: [], ...a } });

  async function save() {
    if (!editing) return;
    const d = editing.draft;
    if (!d.hospital.trim() && !d.department.trim()) return showError(new Error('병원 이름이나 진료과를 입력해 주세요.'));
    setSaving(true);
    try {
      if (editing.id) await m.update('appointments', editing.id, d);
      else await m.add('appointments', d);
      const isNewFuture = !editing.id && new Date(d.dateTime) > new Date();
      setEditing(null);
      if (isNewFuture && Platform.OS !== 'web') {
        Alert.alert('휴대폰 달력에도 넣을까요?', '하루 전과 2시간 전에 알림이 오도록 휴대폰 달력에 일정을 추가합니다.', [
          { text: '아니요', style: 'cancel' },
          { text: '추가', onPress: () => addToPhoneCalendar(parent, d) },
        ]);
      }
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    if (!(await confirm('삭제', '이 진료 기록을 삭제할까요? 붙어 있는 사진도 함께 지워집니다.'))) return;
    try {
      await m.remove('appointments', editing.id);
      await Promise.all((editing.draft.photoIds ?? []).map((id) => photos.remove(id).catch(() => {})));
      setEditing(null);
    } catch (e) {
      showError(e);
    }
  }

  const [, mo, dd] = day.split('-').map(Number);
  const pastDraft = editing ? new Date(editing.draft.dateTime) < new Date() : false;

  return (
    <View>
      <CalendarView items={items} selected={day} onSelect={setDay} color={color} />

      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={[styles.title, { flex: 1 }]}>
          {mo}월 {dd}일 일정
        </Text>
        <Button title="+ 이 날 추가" color={color} onPress={() => setEditing({ draft: blankOn(day) })} style={{ paddingVertical: 8, paddingHorizontal: 14 }} />
      </View>
      {ofDay.length === 0 && <Text style={[styles.sub, { marginBottom: 14 }]}>이 날은 병원 일정이 없어요.</Text>}
      {ofDay.map((a) => (
        <VisitCard key={a.id} a={a} color={color} onPress={() => open(a)} />
      ))}

      <Text style={[styles.title, { marginTop: 10, marginBottom: 8 }]}>다가오는 예약</Text>
      {upcoming.length === 0 && <Empty text="다가오는 예약이 없어요." />}
      {upcoming.map((a) => (
        <VisitCard key={a.id} a={a} color={color} onPress={() => open(a)} />
      ))}

      <FormModal
        visible={!!editing}
        title={editing?.id ? (pastDraft ? '진료 기록' : '예약 수정') : '병원 일정 추가'}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={editing?.id ? remove : undefined}
        saving={saving}
      >
        {editing && (
          <>
            <Field label="병원 이름" value={editing.draft.hospital} onChangeText={(v) => set({ hospital: v })} placeholder="예: 서울대학교병원" />
            {knownHospitals.length > 0 && <ChipPicker options={knownHospitals} value={editing.draft.hospital} onChange={(v) => set({ hospital: v })} color={C.sub} />}
            <Field label="진료과" value={editing.draft.department} onChangeText={(v) => set({ department: v })} placeholder="예: 안과" />
            <ChipPicker options={DEPARTMENTS} value={editing.draft.department} onChange={(v) => set({ department: v })} color={color} />
            <DateField label="진료 일시" mode="datetime" value={editing.draft.dateTime} onChange={(v) => set({ dateTime: v })} />
            <Field label="담당 의사" value={editing.draft.doctor} onChangeText={(v) => set({ doctor: v })} />
            <Field label="메모" value={editing.draft.memo} onChangeText={(v) => set({ memo: v })} placeholder="예: 공복으로 오기, 누가 모시고 갈지" multiline />

            <View style={{ backgroundColor: '#EEF2FB', borderRadius: 12, padding: 12, marginTop: 4, marginBottom: 12 }}>
              <Text style={[styles.title, { fontSize: 16, marginBottom: 2 }]}>진료 결과 · 처방</Text>
              <Text style={[styles.sub, { marginTop: 0, marginBottom: 10 }]}>다녀온 뒤에 적어 두면 병원별 이력에서 모아 볼 수 있어요.</Text>
              <Field
                label="진단 / 진료 내용"
                value={editing.draft.diagnosis ?? ''}
                onChangeText={(v) => set({ diagnosis: v })}
                placeholder="예: 백내장 초기, 안압 정상. 6개월 뒤 재검"
                multiline
              />
              <Field
                label="처방 내용"
                value={editing.draft.prescription ?? ''}
                onChangeText={(v) => set({ prescription: v })}
                placeholder={'예: 타리온정 10mg 1일 2회 14일\n히알루론산 점안액 1일 4회'}
                multiline
              />
              <PhotoStrip label="처방전 · 약봉투 · 검사지 사진" ids={editing.draft.photoIds ?? []} onChange={(ids) => set({ photoIds: ids })} />
            </View>

            {Platform.OS !== 'web' && (
              <Button title="📅 휴대폰 달력에 추가" kind="outline" color={color} onPress={() => addToPhoneCalendar(parent, editing.draft)} />
            )}
          </>
        )}
      </FormModal>
    </View>
  );
}
