import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { departmentColor, type Appointment, type Medication, type Surgery } from '../lib/types';
import { formatDateTime } from './DateField';
import { PhotoStrip } from './PhotoStrip';
import { isPast } from './ScheduleSection';
import { Badge, Button, C, Card, Empty, styles } from './ui';

interface HospitalGroup {
  name: string;
  departments: string[];
  visits: Appointment[]; // 최신순
  meds: Medication[];
  surgeries: Surgery[];
}

const UNKNOWN = '병원 미입력';

export function HospitalsSection({
  appointments,
  medications,
  surgeries,
  color,
}: {
  appointments: Appointment[];
  medications: Medication[];
  surgeries: Surgery[];
  color: string;
}) {
  const [open, setOpen] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, HospitalGroup>();
    const get = (name: string) => {
      const key = name.trim() || UNKNOWN;
      if (!map.has(key)) map.set(key, { name: key, departments: [], visits: [], meds: [], surgeries: [] });
      return map.get(key)!;
    };
    const addDept = (g: HospitalGroup, d?: string) => d && !g.departments.includes(d) && g.departments.push(d);
    for (const a of appointments) {
      const g = get(a.hospital);
      g.visits.push(a);
      addDept(g, a.department);
    }
    for (const m of medications) {
      const g = get(m.hospital);
      g.meds.push(m);
      addDept(g, m.department);
    }
    for (const s of surgeries) {
      const g = get(s.hospital);
      g.surgeries.push(s);
      addDept(g, s.department);
    }
    for (const g of map.values()) g.visits.sort((a, b) => b.dateTime.localeCompare(a.dateTime));
    const last = (g: HospitalGroup) => g.visits.find(isPast)?.dateTime ?? '';
    return [...map.values()].sort((a, b) => (a.name === UNKNOWN ? 1 : b.name === UNKNOWN ? -1 : last(b).localeCompare(last(a))));
  }, [appointments, medications, surgeries]);

  const g = groups.find((x) => x.name === open);

  return (
    <View>
      <Text style={[styles.sub, { marginTop: 0, marginBottom: 12 }]}>병원을 누르면 지난 진료, 처방, 사진, 그 병원에서 받은 약을 모아서 보여 줘요.</Text>
      {groups.length === 0 && <Empty text={'아직 기록된 병원이 없어요.\n달력에서 병원 일정을 추가해 보세요.'} />}
      {groups.map((h) => {
        const past = h.visits.filter(isPast);
        const next = [...h.visits].reverse().find((a) => !isPast(a));
        const active = h.meds.filter((m) => m.active).length;
        return (
          <Card key={h.name} onPress={() => setOpen(h.name)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={[styles.title, { marginRight: 4 }]}>🏥 {h.name}</Text>
              {h.departments.map((d) => (
                <Badge key={d} text={d} color={departmentColor(d)} />
              ))}
            </View>
            <Text style={[styles.sub, { color: C.text }]}>
              {past.length > 0 ? `진료 ${past.length}회 · 최근 ${formatDateTime(past[0].dateTime).split(' (')[0]}` : '아직 다녀온 기록 없음'}
            </Text>
            {next && <Text style={[styles.sub, { color }]}>다음 예약: {formatDateTime(next.dateTime)}</Text>}
            {(active > 0 || h.surgeries.length > 0) && (
              <Text style={styles.sub}>{[active > 0 && `복용 중인 약 ${active}개`, h.surgeries.length > 0 && `수술 ${h.surgeries.length}건`].filter(Boolean).join(' · ')}</Text>
            )}
          </Card>
        );
      })}

      <Modal visible={!!g} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}>
            <Text style={[styles.title, { flex: 1, fontSize: 20 }]} numberOfLines={1}>
              🏥 {g?.name}
            </Text>
            <Button title="닫기" kind="ghost" onPress={() => setOpen(null)} style={{ paddingHorizontal: 8 }} />
          </View>
          {g && (
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 40 }}>
              <Text style={[styles.title, { fontSize: 16, marginBottom: 8 }]}>진료 이력 ({g.visits.length})</Text>
              {g.visits.length === 0 && <Text style={[styles.sub, { marginBottom: 12 }]}>진료 기록이 없어요.</Text>}
              {g.visits.map((a) => (
                <View key={a.id} style={{ flexDirection: 'row' }}>
                  <View style={{ width: 18, alignItems: 'center' }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 20, backgroundColor: isPast(a) ? departmentColor(a.department) : color }} />
                    <View style={{ flex: 1, width: 2, backgroundColor: C.line }} />
                  </View>
                  <Card style={{ flex: 1, marginLeft: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.title, { fontSize: 15, flex: 1 }]}>{formatDateTime(a.dateTime)}</Text>
                      {!isPast(a) && <Badge text="예약" color={color} />}
                    </View>
                    <Text style={styles.sub}>{[a.department, a.doctor && `${a.doctor} 선생님`].filter(Boolean).join(' · ')}</Text>
                    {!!a.diagnosis && <Text style={[styles.sub, { color: C.text }]}>🩺 {a.diagnosis}</Text>}
                    {!!a.prescription && <Text style={[styles.sub, { color: C.text }]}>💊 {a.prescription}</Text>}
                    {!!a.memo && <Text style={styles.sub}>📝 {a.memo}</Text>}
                    <View style={{ marginTop: 8, marginBottom: -12 }}>
                      <PhotoStrip ids={a.photoIds ?? []} />
                    </View>
                  </Card>
                </View>
              ))}

              <Text style={[styles.title, { fontSize: 16, marginTop: 12, marginBottom: 8 }]}>이 병원에서 받은 약 ({g.meds.length})</Text>
              {g.meds.length === 0 && <Text style={styles.sub}>등록된 약이 없어요.</Text>}
              {g.meds.map((m) => (
                <Card key={m.id} style={!m.active ? { opacity: 0.55 } : undefined}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.title, { fontSize: 15, flex: 1 }]}>{m.name}</Text>
                    <Badge text={m.active ? '복용 중' : '복용 끝'} color={m.active ? color : C.sub} />
                  </View>
                  <Text style={styles.sub}>{[m.dosage, m.frequency, m.timing].filter(Boolean).join(' · ')}</Text>
                  {!!m.startDate && <Text style={styles.sub}>{m.startDate}부터 {m.days}</Text>}
                </Card>
              ))}

              {g.surgeries.length > 0 && (
                <>
                  <Text style={[styles.title, { fontSize: 16, marginTop: 12, marginBottom: 8 }]}>수술 ({g.surgeries.length})</Text>
                  {g.surgeries.map((s) => (
                    <Card key={s.id}>
                      <Text style={[styles.title, { fontSize: 15 }]}>{s.name}</Text>
                      <Text style={styles.sub}>{[s.date, s.department].filter(Boolean).join(' · ')}</Text>
                    </Card>
                  ))}
                </>
              )}
              <Pressable onPress={() => setOpen(null)} style={{ padding: 16, alignItems: 'center' }}>
                <Text style={{ color: C.sub }}>닫기</Text>
              </Pressable>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}
