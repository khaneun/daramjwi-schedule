import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useParentMutations } from '../lib/data';
import { SEVERITIES, type AdverseDrug, type ParentId, type Severity } from '../lib/types';
import { confirm, showError } from '../lib/util';
import { DateField, toYmd } from './DateField';
import { FormModal } from './FormModal';
import { PhotoStrip } from './PhotoStrip';
import { usePhotoActions } from '../lib/photos';
import { Badge, Button, C, Card, Empty, Field, Segmented, styles } from './ui';

type Draft = Omit<AdverseDrug, 'id'>;
const blank = (): Draft => ({ name: '', reaction: '', severity: '보통', notedDate: toYmd(new Date()), memo: '' });
export const SEVERITY_COLOR: Record<Severity, string> = { 경미: '#B45309', 보통: '#EA580C', 심각: C.danger };

export function AdverseSection({ parent, items, color }: { parent: ParentId; items: AdverseDrug[]; color: string }) {
  const m = useParentMutations(parent);
  const photos = usePhotoActions();
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const order: Record<Severity, number> = { 심각: 0, 보통: 1, 경미: 2 };
  const sorted = [...items].sort((a, b) => order[a.severity] - order[b.severity] || a.name.localeCompare(b.name));
  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));

  async function save() {
    if (!editing) return;
    if (!editing.draft.name.trim()) return showError(new Error('약 이름을 입력해 주세요.'));
    setSaving(true);
    try {
      if (editing.id) await m.update('adverseDrugs', editing.id, editing.draft);
      else await m.add('adverseDrugs', editing.draft);
      setEditing(null);
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    if (!(await confirm('삭제', '부작용 기록을 삭제할까요?'))) return;
    try {
      await m.remove('adverseDrugs', editing.id);
      await Promise.all((editing.draft.photoIds ?? []).map((id) => photos.remove(id).catch(() => {})));
      setEditing(null);
    } catch (e) {
      showError(e);
    }
  }

  return (
    <View>
      <View style={{ backgroundColor: C.warnBg, borderRadius: 12, padding: 12, marginBottom: 12 }}>
        <Text style={{ color: C.warn, fontSize: 14, lineHeight: 20 }}>
          병원·약국에 갈 때 이 목록을 보여 주세요. 복용약에 같은 이름의 약이 들어오면 앱이 경고해 줍니다.
        </Text>
      </View>
      <Button title="+ 부작용 약 추가" color={color} onPress={() => setEditing({ draft: blank() })} style={{ marginBottom: 14 }} />
      {sorted.length === 0 && <Empty text="기록된 부작용 약이 없어요." />}
      {sorted.map((a) => (
        <Card key={a.id} onPress={() => setEditing({ id: a.id, draft: { ...a } })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge text={a.severity} color={SEVERITY_COLOR[a.severity]} />
            <Text style={[styles.title, { flex: 1 }]}>{a.name}</Text>
          </View>
          {!!a.reaction && <Text style={[styles.sub, { color: C.text, fontSize: 15 }]}>증상: {a.reaction}</Text>}
          {!!a.notedDate && <Text style={styles.sub}>기록일: {a.notedDate}</Text>}
          {!!a.memo && <Text style={styles.sub}>{a.memo}</Text>}
          {!!a.photoIds?.length && <Text style={[styles.sub, { fontSize: 12 }]}>📷 사진 {a.photoIds.length}장</Text>}
        </Card>
      ))}

      <FormModal
        visible={!!editing}
        title={editing?.id ? '부작용 기록 수정' : '부작용 약 추가'}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={editing?.id ? remove : undefined}
        saving={saving}
      >
        {editing && (
          <>
            <Field label="약 이름 또는 성분명" value={editing.draft.name} onChangeText={(v) => set({ name: v })} placeholder="예: 아스피린, 페니실린" />
            <Field label="나타난 부작용" value={editing.draft.reaction} onChangeText={(v) => set({ reaction: v })} placeholder="예: 두드러기, 어지러움" multiline />
            <Text style={styles.label}>심한 정도</Text>
            <View style={{ marginBottom: 12 }}>
              <Segmented
                options={SEVERITIES.map((s) => ({ value: s, label: s }))}
                value={editing.draft.severity}
                onChange={(v) => set({ severity: v })}
                color={SEVERITY_COLOR[editing.draft.severity]}
              />
            </View>
            <DateField label="기록일" mode="date" value={editing.draft.notedDate} onChange={(v) => set({ notedDate: v })} />
            <Field label="메모 (선택)" value={editing.draft.memo} onChangeText={(v) => set({ memo: v })} placeholder="예: OO병원에서 처방, 대체약 OO" multiline />
            <PhotoStrip label="약 · 증상 사진" ids={editing.draft.photoIds ?? []} onChange={(ids) => set({ photoIds: ids })} />
          </>
        )}
      </FormModal>
    </View>
  );
}
