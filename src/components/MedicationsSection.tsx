import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { describeClaudeError, extractMedicineBag, type MedicineBagResult } from '../lib/claude';
import { useParentMutations } from '../lib/data';
import { useFamily } from '../lib/family';
import { PHOTO_SCAN_ENABLED } from '../lib/features';
import { DEPARTMENTS, departmentColor, type AdverseDrug, type Medication, type ParentId } from '../lib/types';
import { confirm, findAdverseMatch, showError } from '../lib/util';
import { DateField, toYmd } from './DateField';
import { FormModal } from './FormModal';
import { PhotoStrip } from './PhotoStrip';
import { usePhotoActions } from '../lib/photos';
import { Badge, Button, C, Card, ChipPicker, Empty, Field, Segmented, styles } from './ui';

type Draft = Omit<Medication, 'id'>;
const blank = (): Draft => ({
  name: '',
  dosage: '',
  frequency: '',
  timing: '',
  days: '',
  purpose: '',
  hospital: '',
  department: '',
  startDate: toYmd(new Date()),
  active: true,
  source: 'manual',
  memo: '',
});

type ScanRow = Draft & { include: boolean };

const ALL = '전체';
const NONE = '진료과 미지정';

export function MedicationsSection({
  parent,
  items,
  adverse,
  color,
}: {
  parent: ParentId;
  items: Medication[];
  adverse: AdverseDrug[];
  color: string;
}) {
  const m = useParentMutations(parent);
  const photos = usePhotoActions();
  const { claudeApiKey, claudeModel } = useFamily();
  const [filter, setFilter] = useState<'active' | 'all'>('active');
  const [editing, setEditing] = useState<{ id?: string; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState<string | null>(null); // 분석 중인 사진 uri
  const [scan, setScan] = useState<{ photo: string; result: MedicineBagResult; rows: ScanRow[] } | null>(null);

  const [dept, setDept] = useState<string>(ALL); // 진료과 필터
  const deptOf = (x: Medication) => x.department?.trim() || NONE;

  const byStatus = useMemo(() => items.filter((x) => filter === 'all' || x.active), [items, filter]);
  // 지금 목록에 있는 진료과만 필터 칩으로 보여 줍니다 (자주 쓰는 과 순서대로).
  const deptCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const x of byStatus) counts.set(deptOf(x), (counts.get(deptOf(x)) ?? 0) + 1);
    const rank = (d: string) => (d === NONE ? 999 : DEPARTMENTS.indexOf(d) === -1 ? 500 : DEPARTMENTS.indexOf(d));
    return [...counts.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
  }, [byStatus]);
  const activeDept = dept === ALL || deptCounts.some(([d]) => d === dept) ? dept : ALL;

  const shown = useMemo(
    () =>
      byStatus
        .filter((x) => activeDept === ALL || deptOf(x) === activeDept)
        .sort(
          (a, b) =>
            Number(b.active) - Number(a.active) || deptOf(a).localeCompare(deptOf(b)) || a.name.localeCompare(b.name),
        ),
    [byStatus, activeDept],
  );
  // 처방 병원 입력할 때 고를 수 있게, 이미 입력된 병원 이름 모음
  const knownHospitals = useMemo(
    () => [...new Set(items.map((x) => x.hospital.trim()).filter(Boolean))].slice(0, 8),
    [items],
  );

  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));

  async function warnIfAdverse(names: string[]) {
    const hits = names.map((n) => ({ n, a: findAdverseMatch(n, adverse) })).filter((h) => h.a);
    if (hits.length === 0) return true;
    const msg = hits.map((h) => `• ${h.n} ↔ ${h.a!.name} (${h.a!.severity}: ${h.a!.reaction || '부작용 기록'})`).join('\n');
    return new Promise<boolean>((resolve) =>
      Alert.alert('⚠️ 부작용 기록이 있는 약', `${msg}\n\n의사·약사에게 꼭 확인하세요. 그래도 저장할까요?`, [
        { text: '취소', style: 'cancel', onPress: () => resolve(false) },
        { text: '저장', onPress: () => resolve(true) },
      ]),
    );
  }

  async function save() {
    if (!editing) return;
    if (!editing.draft.name.trim()) return showError(new Error('약 이름을 입력해 주세요.'));
    if (!editing.id && !(await warnIfAdverse([editing.draft.name]))) return;
    setSaving(true);
    try {
      if (editing.id) await m.update('medications', editing.id, editing.draft);
      else await m.add('medications', editing.draft);
      setEditing(null);
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    if (!(await confirm('약 삭제', '이 약을 목록에서 삭제할까요?\n(복용을 끝낸 약은 "현재 복용 중"을 끄면 기록이 남아요)'))) return;
    try {
      await m.remove('medications', editing.id);
      await Promise.all((editing.draft.photoIds ?? []).map((id) => photos.remove(id).catch(() => {})));
      setEditing(null);
    } catch (e) {
      showError(e);
    }
  }

  // ---------- 약봉투 사진 인식 ----------
  function startScan() {
    if (!claudeApiKey) {
      Alert.alert('Claude API 키 필요', '설정 탭에서 Claude API 키를 먼저 입력해 주세요.');
      return;
    }
    Alert.alert('약봉투 사진', '약 이름과 복용법이 잘 보이게 찍어 주세요.', [
      { text: '카메라로 촬영', onPress: () => pick('camera') },
      { text: '앨범에서 선택', onPress: () => pick('library') },
      { text: '취소', style: 'cancel' },
    ]);
  }

  async function pick(from: 'camera' | 'library') {
    try {
      const perm =
        from === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('권한 필요', from === 'camera' ? '카메라 권한을 허용해 주세요.' : '사진 접근 권한을 허용해 주세요.');
        return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
      const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setScanning(asset.uri);

      // 긴 변 1568px로 줄여서 전송(글자는 충분히 읽히고 전송량·비용은 줄어듭니다)
      const longEdge = Math.max(asset.width, asset.height);
      const resize = longEdge > 1568 ? [{ resize: asset.width >= asset.height ? { width: 1568 } : { height: 1568 } }] : [];
      const img = await manipulateAsync(asset.uri, resize, { compress: 0.85, format: SaveFormat.JPEG, base64: true });
      if (!img.base64) throw new Error('사진을 읽지 못했습니다.');

      const result = await extractMedicineBag({ apiKey: claudeApiKey, model: claudeModel, imageBase64: img.base64 });
      if (!result.readable || result.medications.length === 0) {
        Alert.alert('약 정보를 찾지 못했어요', result.notes || '약봉투가 잘 보이도록 다시 찍어 주세요.');
        return;
      }
      const hospital = result.hospital;
      const department = result.department;
      const startDate = /^\d{4}-\d{2}-\d{2}$/.test(result.prescribedDate) ? result.prescribedDate : toYmd(new Date());
      setScan({
        photo: img.uri,
        result,
        rows: result.medications.map((x) => ({
          ...blank(),
          ...x,
          hospital,
          department,
          startDate,
          source: 'photo',
          memo: result.pharmacy ? `${result.pharmacy} 조제` : '',
          include: true,
        })),
      });
    } catch (e) {
      Alert.alert('사진 분석 실패', describeClaudeError(e));
    } finally {
      setScanning(null);
    }
  }

  const setRow = (i: number, patch: Partial<ScanRow>) =>
    setScan((s) => (s ? { ...s, rows: s.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) } : s));

  async function saveScan() {
    if (!scan) return;
    const rows = scan.rows.filter((r) => r.include && r.name.trim());
    if (rows.length === 0) return showError(new Error('저장할 약을 하나 이상 선택해 주세요.'));
    if (!(await warnIfAdverse(rows.map((r) => r.name)))) return;
    setSaving(true);
    try {
      await m.addMany(
        'medications',
        rows.map(({ include: _include, ...r }) => r),
      );
      setScan(null);
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        {PHOTO_SCAN_ENABLED && <Button title="📷 약봉투 사진" color={color} onPress={startScan} style={{ flex: 1 }} />}
        <Button
          title="+ 약 추가"
          kind={PHOTO_SCAN_ENABLED ? 'outline' : 'primary'}
          color={color}
          onPress={() => setEditing({ draft: blank() })}
          style={{ flex: 1 }}
        />
      </View>
      <View style={{ marginBottom: 12 }}>
        <Segmented
          options={[
            { value: 'active', label: `복용 중 (${items.filter((x) => x.active).length})` },
            { value: 'all', label: `전체 (${items.length})` },
          ]}
          value={filter}
          onChange={setFilter}
          color={color}
        />
      </View>

      {deptCounts.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ gap: 6 }}>
          {[[ALL, byStatus.length] as [string, number], ...deptCounts].map(([d, n]) => {
            const on = d === activeDept;
            const c = d === ALL ? color : departmentColor(d === NONE ? '' : d);
            return (
              <Pressable key={d} onPress={() => setDept(d)} style={[styles.chip, { borderColor: c }, on && { backgroundColor: c }]}>
                <Text style={[styles.chipText, { color: on ? '#fff' : c }]}>
                  {d} {n}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {scanning && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image source={{ uri: scanning }} style={{ width: 56, height: 56, borderRadius: 8 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>약봉투 읽는 중…</Text>
            <Text style={styles.sub}>Claude가 약 이름과 복용법을 확인하고 있어요.</Text>
          </View>
          <ActivityIndicator color={color} />
        </Card>
      )}

      {shown.length === 0 && !scanning && <Empty text={PHOTO_SCAN_ENABLED ? '등록된 약이 없어요.\n약봉투를 찍으면 자동으로 정리해 드려요.' : '등록된 약이 없어요.\n위 버튼으로 드시는 약을 추가해 보세요.'} />}
      {shown.map((x) => {
        const hit = findAdverseMatch(x.name, adverse);
        return (
          <Card key={x.id} onPress={() => setEditing({ id: x.id, draft: { department: '', ...x } })} style={!x.active ? { opacity: 0.55 } : undefined}>
            {!!(x.department || x.hospital) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                {!!x.department && <Badge text={x.department} color={departmentColor(x.department)} />}
                {!!x.hospital && (
                  <Text style={{ fontSize: 13, color: C.sub, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                    🏥 {x.hospital}
                  </Text>
                )}
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.title, { flex: 1 }]}>{x.name}</Text>
              {!x.active && <Badge text="복용 끝" color={C.sub} />}
              {x.source === 'photo' && <Badge text="사진 인식" color={C.primary} />}
            </View>
            <Text style={[styles.sub, { color: C.text, fontSize: 15 }]}>
              {[x.dosage, x.frequency, x.timing].filter(Boolean).join(' · ') || '복용법 미입력'}
            </Text>
            {!!x.purpose && <Text style={styles.sub}>{x.purpose}</Text>}
            {!!x.photoIds?.length && <Text style={[styles.sub, { fontSize: 12 }]}>📷 사진 {x.photoIds.length}장</Text>}
            {!!(x.startDate || x.days) && (
              <Text style={styles.sub}>{[x.startDate && `${x.startDate}부터`, x.days].filter(Boolean).join(' ')}</Text>
            )}
            {hit && (
              <View style={{ backgroundColor: '#FDECEC', borderRadius: 8, padding: 8, marginTop: 8 }}>
                <Text style={{ color: C.danger, fontWeight: '700' }}>⚠️ 부작용 기록: {hit.name} ({hit.reaction || hit.severity})</Text>
              </View>
            )}
          </Card>
        );
      })}

      {/* 직접 입력 / 수정 */}
      <FormModal
        visible={!!editing}
        title={editing?.id ? '약 정보 수정' : '약 추가'}
        onClose={() => setEditing(null)}
        onSave={save}
        onDelete={editing?.id ? remove : undefined}
        saving={saving}
      >
        {editing && (
          <>
            <Field label="약 이름" value={editing.draft.name} onChangeText={(v) => set({ name: v })} placeholder="예: 아모디핀정 5mg" />
            <Field label="1회 투약량" value={editing.draft.dosage} onChangeText={(v) => set({ dosage: v })} placeholder="예: 1정" />
            <Field label="복용 횟수" value={editing.draft.frequency} onChangeText={(v) => set({ frequency: v })} placeholder="예: 하루 2회" />
            <Field label="복용 시기" value={editing.draft.timing} onChangeText={(v) => set({ timing: v })} placeholder="예: 아침·저녁 식후 30분" />
            <Field label="효능 / 용도" value={editing.draft.purpose} onChangeText={(v) => set({ purpose: v })} placeholder="예: 혈압약" />
            <Field label="처방 병원" value={editing.draft.hospital} onChangeText={(v) => set({ hospital: v })} placeholder="예: 서울밝은안과" />
            {knownHospitals.length > 0 && (
              <ChipPicker options={knownHospitals} value={editing.draft.hospital} onChange={(v) => set({ hospital: v })} color={C.sub} />
            )}
            <Field label="진료과" value={editing.draft.department ?? ''} onChangeText={(v) => set({ department: v })} placeholder="예: 안과" />
            <ChipPicker options={DEPARTMENTS} value={editing.draft.department ?? ''} onChange={(v) => set({ department: v })} color={color} />
            <DateField label="복용 시작일" mode="date" value={editing.draft.startDate} onChange={(v) => set({ startDate: v })} />
            <Field label="처방 일수" value={editing.draft.days} onChangeText={(v) => set({ days: v })} placeholder="예: 30일" />
            <Field label="메모" value={editing.draft.memo} onChangeText={(v) => set({ memo: v })} multiline />
            <PhotoStrip label="약 · 약봉투 사진" ids={editing.draft.photoIds ?? []} onChange={(ids) => set({ photoIds: ids })} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={[styles.title, { fontSize: 16 }]}>현재 복용 중</Text>
              <Switch value={editing.draft.active} onValueChange={(v) => set({ active: v })} />
            </View>
          </>
        )}
      </FormModal>

      {/* 사진 인식 결과 확인 */}
      <FormModal
        visible={!!scan}
        title="약봉투 인식 결과"
        onClose={() => setScan(null)}
        onSave={saveScan}
        saving={saving}
        saveLabel={`선택한 약 ${scan?.rows.filter((r) => r.include).length ?? 0}개 저장`}
      >
        {scan && (
          <>
            <Image source={{ uri: scan.photo }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 12 }} resizeMode="contain" />
            <Text style={[styles.sub, { marginBottom: 8 }]}>
              {[scan.result.hospital, scan.result.department, scan.result.pharmacy, scan.result.prescribedDate].filter(Boolean).join(' · ')}
            </Text>
            <View style={{ backgroundColor: C.warnBg, borderRadius: 10, padding: 10, marginBottom: 12 }}>
              <Text style={{ color: C.warn, lineHeight: 20 }}>
                AI가 읽은 결과입니다. 약봉투와 비교해서 틀린 곳은 고쳐 주세요.
                {scan.result.notes ? `\n참고: ${scan.result.notes}` : ''}
              </Text>
            </View>
            {scan.rows.map((r, i) => {
              const hit = findAdverseMatch(r.name, adverse);
              return (
                <Card key={i} style={!r.include ? { opacity: 0.5 } : undefined}>
                  <Pressable onPress={() => setRow(i, { include: !r.include })} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontSize: 20, marginRight: 8 }}>{r.include ? '☑️' : '⬜'}</Text>
                    <Text style={[styles.title, { flex: 1 }]}>{r.include ? '저장함' : '저장 안 함'}</Text>
                  </Pressable>
                  {hit && <Text style={{ color: C.danger, fontWeight: '700', marginBottom: 8 }}>⚠️ 부작용 기록: {hit.name}</Text>}
                  <Field label="약 이름" value={r.name} onChangeText={(v) => setRow(i, { name: v })} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Field label="1회량" value={r.dosage} onChangeText={(v) => setRow(i, { dosage: v })} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label="횟수" value={r.frequency} onChangeText={(v) => setRow(i, { frequency: v })} />
                    </View>
                  </View>
                  <Field label="복용 시기" value={r.timing} onChangeText={(v) => setRow(i, { timing: v })} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Field label="효능" value={r.purpose} onChangeText={(v) => setRow(i, { purpose: v })} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Field label="일수" value={r.days} onChangeText={(v) => setRow(i, { days: v })} />
                    </View>
                  </View>
                </Card>
              );
            })}
          </>
        )}
      </FormModal>
    </View>
  );
}
