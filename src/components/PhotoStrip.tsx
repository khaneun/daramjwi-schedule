import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { compressPhoto, usePhoto, usePhotoActions } from '../lib/photos';
import { MAX_PHOTOS } from '../lib/types';
import { showError } from '../lib/util';
import { C, styles } from './ui';

const SIZE = 76;

function Thumb({ id, onPress, onRemove }: { id: string; onPress: () => void; onRemove?: () => void }) {
  const { uri, failed } = usePhoto(id);
  return (
    <Pressable onPress={onPress} style={{ width: SIZE, height: SIZE, borderRadius: 10, overflow: 'hidden', backgroundColor: '#E9ECF3' }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: SIZE, height: SIZE }} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {failed ? <Text style={{ fontSize: 11, color: C.sub }}>없음</Text> : <ActivityIndicator />}
        </View>
      )}
      {onRemove && (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          style={{ position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>✕</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

function FullPhoto({ id }: { id: string }) {
  const { uri } = usePhoto(id);
  return uri ? <Image source={{ uri }} style={{ flex: 1 }} resizeMode="contain" /> : <ActivityIndicator color="#fff" style={{ flex: 1 }} />;
}

/** 사진 목록. editable이면 추가/삭제, 아니면 보기만. 사진을 누르면 크게 봅니다. */
export function PhotoStrip({
  ids,
  onChange,
  label = '사진',
}: {
  ids: string[];
  onChange?: (ids: string[]) => void;
  label?: string;
}) {
  const actions = usePhotoActions();
  const [busy, setBusy] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const editable = !!onChange;
  const left = MAX_PHOTOS - ids.length;

  if (!editable && ids.length === 0) return null;

  async function pick(from: 'camera' | 'library') {
    try {
      const perm = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return Alert.alert('권한 필요', from === 'camera' ? '카메라 권한을 허용해 주세요.' : '사진 접근 권한을 허용해 주세요.');
      const res =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: true, selectionLimit: left });
      if (res.canceled || !res.assets?.length) return;
      const assets = res.assets.slice(0, left);
      if (res.assets.length > left) Alert.alert('사진 개수 제한', `기록 하나에 사진은 최대 ${MAX_PHOTOS}장까지예요. ${assets.length}장만 추가할게요.`);
      setBusy(assets.length);
      const added: string[] = [];
      for (const a of assets) {
        const b64 = await compressPhoto(a.uri, a.width, a.height);
        added.push(await actions.upload(b64));
        setBusy((n) => n - 1);
      }
      onChange?.([...ids, ...added]);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(0);
    }
  }

  function add() {
    if (left <= 0) return Alert.alert('사진 개수 제한', `기록 하나에 사진은 최대 ${MAX_PHOTOS}장까지 저장할 수 있어요.`);
    Alert.alert('사진 추가', `${left}장 더 추가할 수 있어요.`, [
      { text: '카메라로 촬영', onPress: () => pick('camera') },
      { text: '앨범에서 선택', onPress: () => pick('library') },
      { text: '취소', style: 'cancel' },
    ]);
  }

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>
        {label} {editable ? `(${ids.length}/${MAX_PHOTOS})` : `${ids.length}장`}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {ids.map((id, i) => (
          <Thumb key={id} id={id} onPress={() => setViewing(i)} onRemove={editable ? () => onChange!(ids.filter((x) => x !== id)) : undefined} />
        ))}
        {editable && busy > 0 && (
          <View style={{ width: SIZE, height: SIZE, borderRadius: 10, backgroundColor: '#E9ECF3', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator />
            <Text style={{ fontSize: 11, color: C.sub, marginTop: 4 }}>{busy}장 저장 중</Text>
          </View>
        )}
        {editable && busy === 0 && left > 0 && (
          <Pressable
            onPress={add}
            style={{ width: SIZE, height: SIZE, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.sub, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 22 }}>📷</Text>
            <Text style={{ fontSize: 12, color: C.sub, fontWeight: '700' }}>사진 추가</Text>
          </Pressable>
        )}
      </ScrollView>

      <Modal visible={viewing !== null} transparent={false} animationType="fade" onRequestClose={() => setViewing(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}>
            <Text style={{ color: '#fff', fontSize: 16, flex: 1 }}>
              {viewing !== null ? `${viewing + 1} / ${ids.length}` : ''}
            </Text>
            <Pressable onPress={() => setViewing(null)} hitSlop={10}>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>닫기</Text>
            </Pressable>
          </View>
          {viewing !== null && ids[viewing] && <FullPhoto id={ids[viewing]} />}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 16 }}>
            <Pressable disabled={!viewing} onPress={() => setViewing((v) => (v ? v - 1 : v))} style={{ opacity: viewing ? 1 : 0.3, padding: 8 }}>
              <Text style={{ color: '#fff', fontSize: 17 }}>◀ 이전</Text>
            </Pressable>
            <Pressable
              disabled={viewing === null || viewing >= ids.length - 1}
              onPress={() => setViewing((v) => (v !== null && v < ids.length - 1 ? v + 1 : v))}
              style={{ opacity: viewing !== null && viewing < ids.length - 1 ? 1 : 0.3, padding: 8 }}
            >
              <Text style={{ color: '#fff', fontSize: 17 }}>다음 ▶</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
