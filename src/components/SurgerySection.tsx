import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useParentMutations } from '../lib/data';
import { usePhotoActions } from '../lib/photos';
import { DEPARTMENTS, departmentColor, type ParentId, type Surgery } from '../lib/types';
import { confirm, showError } from '../lib/util';
import { FormModal } from './FormModal';
import { PhotoStrip } from './PhotoStrip';
import { Badge, Button, C, Card, ChipPicker, Empty, Field, styles } from './ui';

type Draft = Omit<Surgery, 'id'>;
const blank = (): Draft => ({ name: '', date: '', hospital: '', department: '', doctor: '', anesthesia: '', memo: '', photoIds: [] });
const ANESTHESIA = ['전신마취', '척추마취', '부분마취', '국소마취'];

export function SurgerySection({ parent, items, knownHospitals, color }: { parent: ParentId; items: Surgery[]; knownHospitals: string[]; color: string }) {
  const m = useParentMutations(parent);
  const photos = usePhotoActions();
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const sorted = useMemo(() => [...items].sort((a, b) => (b.date || '').localeCompare(a.date || '')), [items]);
  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));

  async function save() {
    if (!editing) return;
    const d = editing.draft;
    if (!d.name.trim()) return showError(new Error('수술 이름을 입력해 주세요.'));
    if (d.date && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(d.date.trim())) return showError(new Error('날짜는 2019-05-20, 2019-05, 2019 중 한 가지 형식으로 적어 주세요.'));
    setSaving(true);
    try {
      if (editing.id) await m.update('surgeries', editing.id, { ...d, date: d.date.trim() });
      else await m.add('surgeries', { ...d, date: d.date.trim() });
      setEditing(null);
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    if (!(await confirm('삭제', '수술 기록을 삭제할까요? 붙어 있는 사진도 함께 지워집니다.'))) return;
    try {
      await m.remove('surgeries', editing.id);
      await Promise.all((editing.draft.photoIds ?? []).map((id) => photos.remove(id).catch(() => {})));
      setEditing(null);
    } catch (e) {
      showError(e);
    }
  }

  return (
    <View>
      <Button title="+ 수술 이력 추가" color={color} onPress={() => setEditing({ draft: blank() })} style={{ marginBottom: 14 }} />
      {sorted.length === 0 && <Empty text={'기록된 수술이 없어요.\n예전 수술도 생각나는 대로 적어 두세요.'} />}
      {sorted.map((s) => (
        <Card key={s.id} onPress={() => setEditing({ id: s.id, draft: { ...blank(), ...s } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {!!s.date && <Badge text={s.date} color={C.text} />}
            {!!s.department && <Badge text={s.department} color={departmentColor(s.department)} />}
          </View>
          <Text style={[styles.title, { marginTop: 6 }]}>{s.name}</Text>
          {!!(s.hospital || s.doctor) && <Text style={styles.sub}>🏥 {[s.hospital, s.doctor && `${s.doctor} 선생님`].filter(Boolean).join(' · ')}</Text>}
          {!!s.anesthesia && <Text style={styles.sub}>{s.anesthesia}</Text>}
          {!!s.memo && (
            <Text style={styles.sub} numberOfLines={3}>
              📝 {s.memo}
            </Text>
          )}
          {!!s.photoIds?.length && <Text style={[styles.sub, { fontSize: 12 }]}>📷 사진 {s.photoIds.length}장</Text>}
        </Card>
      ))}

      <FormModal
        visible={!!editing}
        title={editing?.id ? '수술 이력 수정' : '수술 이력 추가'}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={editing?.id ? remove : undefined}
        saving={saving}
      >
        {editing && (
          <>
            <Field label="수술 이름" value={editing.draft.name} onChangeText={(v) => set({ name: v })} placeholder="예: 백내장 수술 (오른쪽 눈)" />
            <Field
              label="수술 날짜"
              value={editing.draft.date}
              onChangeText={(v) => set({ date: v })}
              placeholder="예: 2019-05-20 (모르면 2019-05 또는 2019)"
              keyboardType="numbers-and-punctuation"
            />
            <Field label="병원" value={editing.draft.hospital} onChangeText={(v) => set({ hospital: v })} />
            {knownHospitals.length > 0 && <ChipPicker options={knownHospitals} value={editing.draft.hospital} onChange={(v) => set({ hospital: v })} color={C.sub} />}
            <Field label="진료과" value={editing.draft.department} onChangeText={(v) => set({ department: v })} />
            <ChipPicker options={DEPARTMENTS} value={editing.draft.department} onChange={(v) => set({ department: v })} color={color} />
            <Field label="집도의" value={editing.draft.doctor} onChangeText={(v) => set({ doctor: v })} />
            <Text style={styles.label}>마취</Text>
            <ChipPicker options={ANESTHESIA} value={editing.draft.anesthesia} onChange={(v) => set({ anesthesia: v })} color={color} />
            <Field
              label="경과 · 주의사항"
              value={editing.draft.memo}
              onChangeText={(v) => set({ memo: v })}
              placeholder="예: 인공수정체 삽입. 수술 후 안약 한 달. 합병증 없음"
              multiline
            />
            <PhotoStrip label="소견서 · 수술 기록 사진" ids={editing.draft.photoIds ?? []} onChange={(ids) => set({ photoIds: ids })} />
          </>
        )}
      </FormModal>
    </View>
  );
}
