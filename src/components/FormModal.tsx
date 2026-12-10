import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, C, styles } from './ui';

export function FormModal({
  visible,
  title,
  onClose,
  onSave,
  onDelete,
  saving,
  saveLabel = '저장',
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  saving?: boolean;
  saveLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}>
            <Text style={[styles.title, { flex: 1, fontSize: 20 }]}>{title}</Text>
            <Button title="닫기" kind="ghost" onPress={onClose} style={{ paddingHorizontal: 8 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderColor: C.line }}>
            {onDelete && <Button title="삭제" kind="danger" onPress={onDelete} style={{ flex: 1 }} />}
            <Button title={saveLabel} onPress={onSave} loading={saving} style={{ flex: 2 }} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
