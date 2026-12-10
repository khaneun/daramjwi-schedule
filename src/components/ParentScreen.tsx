import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useParentCollection } from '../lib/data';
import { useFamily } from '../lib/family';
import { isFirebaseConfigured } from '../lib/firebase';
import { PARENT_LABEL, type ParentId } from '../lib/types';
import { dDay } from '../lib/util';
import { AdverseSection } from './AdverseSection';
import { HospitalsSection } from './HospitalsSection';
import { ScheduleSection } from './ScheduleSection';
import { SurgerySection } from './SurgerySection';
import { formatDateTime } from './DateField';
import { MedicationsSection } from './MedicationsSection';
import { Button, C, Card, Segmented, styles } from './ui';

type Section = 'calendar' | 'hospitals' | 'medications' | 'adverse' | 'surgery';

export function ParentScreen({ parent }: { parent: ParentId }) {
  const color = parent === 'mom' ? C.mom : C.dad;
  const { familyCode, ready } = useFamily();
  const [section, setSection] = useState<Section>('calendar');
  const appts = useParentCollection(parent, 'appointments');
  const meds = useParentCollection(parent, 'medications');
  const adverse = useParentCollection(parent, 'adverseDrugs');
  const surgeries = useParentCollection(parent, 'surgeries');

  if (!ready) return <ActivityIndicator style={{ marginTop: 80 }} />;

  if (!isFirebaseConfigured || !familyCode) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center' }}>
        <Text style={[styles.title, { textAlign: 'center', fontSize: 20 }]}>
          {isFirebaseConfigured ? '가족 코드를 먼저 설정해 주세요' : 'Firebase 설정이 필요해요'}
        </Text>
        <Text style={[styles.sub, { textAlign: 'center', marginVertical: 12 }]}>
          {isFirebaseConfigured
            ? '같은 가족 코드를 쓰는 형제·자매끼리 정보가 실시간으로 공유됩니다.'
            : 'README의 안내에 따라 .env 파일에 Firebase 정보를 넣고 앱을 다시 실행하세요.'}
        </Text>
        {isFirebaseConfigured && <Button title="설정으로 가기" color={color} onPress={() => router.navigate('/settings')} />}
      </SafeAreaView>
    );
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const next = [...appts.items].filter((a) => new Date(a.dateTime) >= now).sort((a, b) => a.dateTime.localeCompare(b.dateTime))[0];
  const activeMeds = meds.items.filter((m) => m.active).length;
  const err = appts.error || meds.error || adverse.error || surgeries.error;
  const knownHospitals = [...new Set([...appts.items, ...meds.items].map((x) => x.hospital.trim()).filter(Boolean))].slice(0, 8);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ fontSize: 28, fontWeight: '800', color, marginBottom: 12 }}>{PARENT_LABEL[parent]}</Text>

        <Card style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>다음 병원</Text>
            {next ? (
              <>
                <Text style={[styles.title, { fontSize: 16 }]} numberOfLines={1}>
                  {dDay(next.dateTime)} · {next.department || next.hospital}
                </Text>
                <Text style={[styles.sub, { marginTop: 2 }]}>{formatDateTime(next.dateTime)}</Text>
              </>
            ) : (
              <Text style={styles.sub}>예약 없음</Text>
            )}
          </View>
          <View style={{ width: 1, backgroundColor: C.line }} />
          <View style={{ width: 90 }}>
            <Text style={styles.label}>복용 중</Text>
            <Text style={[styles.title, { fontSize: 22, color }]}>{activeMeds}개</Text>
            {adverse.items.length > 0 && <Text style={{ color: C.danger, fontSize: 12, marginTop: 2 }}>부작용 {adverse.items.length}건</Text>}
          </View>
        </Card>

        {!!err && (
          <Card style={{ backgroundColor: '#FDECEC' }}>
            <Text style={{ color: C.danger }}>불러오기 오류: {err}</Text>
          </Card>
        )}

        <View style={{ marginVertical: 12 }}>
          <Segmented
            options={[
              { value: 'calendar', label: '달력' },
              { value: 'hospitals', label: '병원별' },
              { value: 'medications', label: '복용약' },
              { value: 'adverse', label: '부작용' },
              { value: 'surgery', label: '수술' },
            ]}
            value={section}
            onChange={setSection}
            color={color}
          />
        </View>

        {section === 'calendar' && <ScheduleSection parent={parent} items={appts.items} color={color} />}
        {section === 'hospitals' && (
          <HospitalsSection appointments={appts.items} medications={meds.items} surgeries={surgeries.items} color={color} />
        )}
        {section === 'medications' && <MedicationsSection parent={parent} items={meds.items} adverse={adverse.items} color={color} />}
        {section === 'adverse' && <AdverseSection parent={parent} items={adverse.items} color={color} />}
        {section === 'surgery' && <SurgerySection parent={parent} items={surgeries.items} knownHospitals={knownHospitals} color={color} />}
      </ScrollView>
    </SafeAreaView>
  );
}
