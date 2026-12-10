import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { C, styles } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
export const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const h = d.getHours();
  const ampm = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]}) ${ampm} ${h12}:${pad(d.getMinutes())}`;
}

/** mode='datetime'은 ISO 문자열, mode='date'는 YYYY-MM-DD 문자열을 주고받습니다. */
export function DateField({
  label,
  value,
  onChange,
  mode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  mode: 'date' | 'datetime';
}) {
  const parsed = value ? new Date(mode === 'date' ? `${value}T00:00:00` : value) : new Date();
  const date = isNaN(parsed.getTime()) ? new Date() : parsed;
  const emit = (d: Date) => onChange(mode === 'date' ? toYmd(d) : d.toISOString());

  if (Platform.OS === 'ios') {
    return (
      <View style={{ marginBottom: 12 }}>
        <Text style={styles.label}>{label}</Text>
        <View style={{ alignItems: 'flex-start' }}>
          <DateTimePicker
            value={date}
            mode={mode}
            display="compact"
            locale="ko-KR"
            minuteInterval={5}
            onChange={(_, d) => d && emit(d)}
          />
        </View>
      </View>
    );
  }

  // 안드로이드: 날짜 선택 → (필요하면) 시간 선택 순서로 대화상자를 엽니다.
  const open = () => {
    DateTimePickerAndroid.open({
      value: date,
      mode: 'date',
      onChange: (e, picked) => {
        if (e.type !== 'set' || !picked) return;
        if (mode === 'date') return emit(picked);
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          is24Hour: false,
          onChange: (e2, t) => {
            if (e2.type !== 'set' || !t) return;
            const merged = new Date(picked);
            merged.setHours(t.getHours(), t.getMinutes(), 0, 0);
            emit(merged);
          },
        });
      },
    });
  };

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={open} style={styles.input}>
        <Text style={{ fontSize: 16, color: value ? C.text : '#A0A6B1' }}>
          {value ? (mode === 'date' ? value : formatDateTime(value)) : '눌러서 선택'}
        </Text>
      </Pressable>
    </View>
  );
}
