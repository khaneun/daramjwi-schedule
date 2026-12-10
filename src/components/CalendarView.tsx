import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { departmentColor, type Appointment } from '../lib/types';
import { toYmd } from './DateField';
import { C } from './ui';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 한 달 달력. 진료/예약이 있는 날에 진료과 색깔 점과 과 이름을 표시합니다. */
export function CalendarView({
  items,
  selected,
  onSelect,
  color,
}: {
  items: Appointment[];
  selected: string; // YYYY-MM-DD
  onSelect: (ymd: string) => void;
  color: string;
}) {
  const [month, setMonth] = useState(() => {
    const d = new Date(`${selected}T00:00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const today = toYmd(new Date());

  const byDay = useMemo(() => {
    const m = new Map<string, Appointment[]>();
    for (const a of items) {
      const k = toYmd(new Date(a.dateTime));
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    return m;
  }, [items]);

  const cells = useMemo(() => {
    const first = month.getDay();
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const arr: (Date | null)[] = Array(first).fill(null);
    for (let d = 1; d <= days; d++) arr.push(new Date(month.getFullYear(), month.getMonth(), d));
    while (arr.length % 7) arr.push(null);
    return arr;
  }, [month]);

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const monthCount = items.filter((a) => {
    const d = new Date(a.dateTime);
    return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
  }).length;

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 10, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Pressable onPress={() => shift(-1)} hitSlop={10} style={{ padding: 8 }}>
          <Text style={{ fontSize: 18, color: C.sub }}>◀</Text>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>
            {month.getFullYear()}년 {month.getMonth() + 1}월
          </Text>
          <Text style={{ fontSize: 12, color: C.sub }}>병원 일정 {monthCount}건</Text>
        </View>
        <Pressable onPress={() => shift(1)} hitSlop={10} style={{ padding: 8 }}>
          <Text style={{ fontSize: 18, color: C.sub }}>▶</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((w, i) => (
          <Text key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: i === 0 ? C.danger : i === 6 ? C.primary : C.sub, paddingVertical: 4 }}>
            {w}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 58 }} />;
          const k = toYmd(d);
          const evs = byDay.get(k) ?? [];
          const isSel = k === selected;
          const isToday = k === today;
          const past = k < today;
          return (
            <Pressable key={i} onPress={() => onSelect(k)} style={{ width: `${100 / 7}%`, height: 58, padding: 2 }}>
              <View style={{ flex: 1, borderRadius: 10, alignItems: 'center', paddingTop: 4, backgroundColor: isSel ? color + '22' : 'transparent', borderWidth: isSel ? 1.5 : 0, borderColor: color }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? color : 'transparent' }}>
                  <Text style={{ fontSize: 14, fontWeight: isToday ? '800' : '600', color: isToday ? '#fff' : d.getDay() === 0 ? C.danger : C.text }}>{d.getDate()}</Text>
                </View>
                {evs.slice(0, 2).map((a) => (
                  <Text
                    key={a.id}
                    numberOfLines={1}
                    style={{
                      fontSize: 9,
                      fontWeight: '700',
                      color: '#fff',
                      backgroundColor: departmentColor(a.department),
                      opacity: past ? 0.55 : 1,
                      borderRadius: 4,
                      paddingHorizontal: 2,
                      marginTop: 2,
                      maxWidth: '96%',
                      overflow: 'hidden',
                    }}
                  >
                    {a.department || a.hospital || '진료'}
                  </Text>
                ))}
                {evs.length > 2 && <Text style={{ fontSize: 9, color: C.sub }}>+{evs.length - 2}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        onPress={() => {
          const t = new Date();
          setMonth(new Date(t.getFullYear(), t.getMonth(), 1));
          onSelect(today);
        }}
        style={{ alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 14 }}
      >
        <Text style={{ color, fontWeight: '700' }}>오늘로</Text>
      </Pressable>
    </View>
  );
}
