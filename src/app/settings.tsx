import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, C, Card, Field, Segmented, styles } from '../components/ui';
import { CLAUDE_MODELS, generateFamilyCode, normalizeFamilyCode, useFamily } from '../lib/family';
import { PHOTO_SCAN_ENABLED } from '../lib/features';
import { isFirebaseConfigured } from '../lib/firebase';
import { confirm, showError } from '../lib/util';

export default function SettingsScreen() {
  const f = useFamily();
  const [nick, setNick] = useState(f.nickname);
  const [joinCode, setJoinCode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(f.claudeModel);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => setNick(f.nickname), [f.nickname]);
  useEffect(() => setModel(f.claudeModel), [f.claudeModel]);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(null);
    }
  }

  const maskedKey = f.claudeApiKey ? `${f.claudeApiKey.slice(0, 10)}…${f.claudeApiKey.slice(-4)}` : '없음';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 28, fontWeight: '800', color: C.text, marginBottom: 12 }}>설정</Text>

        {!isFirebaseConfigured && (
          <Card style={{ backgroundColor: '#FDECEC' }}>
            <Text style={{ color: C.danger, lineHeight: 20 }}>
              Firebase 정보가 없습니다. README의 "Firebase 설정"대로 .env 파일을 만든 뒤 앱을 다시 실행하세요.
            </Text>
          </Card>
        )}

        {/* 내 이름 */}
        <Card>
          <Text style={styles.title}>내 이름</Text>
          <Text style={[styles.sub, { marginBottom: 10 }]}>누가 수정했는지 기록에 표시됩니다.</Text>
          <Field label="이름" value={nick} onChangeText={setNick} placeholder="예: 기훈, 큰딸" />
          <Button title="저장" kind="outline" onPress={() => run('nick', () => f.setNickname(nick.trim()))} loading={busy === 'nick'} />
        </Card>

        {/* 가족 공유 */}
        <Card>
          <Text style={styles.title}>가족 공유</Text>
          {f.familyCode ? (
            <>
              <Text style={styles.sub}>형제·자매에게 아래 코드를 알려 주세요. 같은 코드를 입력하면 모든 정보가 실시간으로 공유됩니다.</Text>
              <Text style={{ fontSize: 26, fontWeight: '800', letterSpacing: 2, textAlign: 'center', marginVertical: 14, color: C.primary }}>
                {f.familyCode}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  title="코드 보내기"
                  style={{ flex: 1 }}
                  onPress={() =>
                    Share.share({ message: `엄빠건강케어 앱 가족 코드: ${f.familyCode}\n설정 탭 > 코드로 참여하기에 입력하세요.` })
                  }
                />
                <Button
                  title="가족에서 나가기"
                  kind="danger"
                  style={{ flex: 1 }}
                  onPress={async () => {
                    if (await confirm('가족에서 나가기', '이 기기에서만 연결이 끊어지고 데이터는 그대로 남아요. 다시 들어오려면 코드가 필요합니다.', '나가기')) {
                      run('leave', () => f.setFamilyCode(null));
                    }
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.sub, { marginBottom: 12 }]}>
                처음 쓰는 사람이 "새 가족 만들기"를 누르고, 나머지 가족은 그 코드로 참여하세요.
              </Text>
              <Button
                title="새 가족 만들기"
                disabled={!isFirebaseConfigured}
                loading={busy === 'create'}
                onPress={() => run('create', () => f.setFamilyCode(generateFamilyCode()))}
                style={{ marginBottom: 16 }}
              />
              <Field label="받은 가족 코드" value={joinCode} onChangeText={setJoinCode} autoCapitalize="characters" placeholder="ABCD-EFGH-JKLM" />
              <Button
                title="코드로 참여하기"
                kind="outline"
                disabled={!isFirebaseConfigured}
                loading={busy === 'join'}
                onPress={() =>
                  run('join', async () => {
                    const code = normalizeFamilyCode(joinCode);
                    if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) throw new Error('코드 형식을 확인해 주세요. (예: ABCD-EFGH-JKLM)');
                    await f.setFamilyCode(code);
                    setJoinCode('');
                  })
                }
              />
            </>
          )}
          {!!f.error && <Text style={{ color: C.danger, marginTop: 10 }}>{f.error}</Text>}
        </Card>

        {/* Claude API */}
        {PHOTO_SCAN_ENABLED && (
        <Card>
          <Text style={styles.title}>Claude API (약봉투 인식)</Text>
          <Text style={styles.sub}>현재 키: {maskedKey}</Text>
          <Text style={[styles.sub, { marginBottom: 10 }]}>
            키는 가족 모두가 함께 씁니다. console.anthropic.com 에서 발급받으세요.
          </Text>
          <Field
            label="새 API 키 (바꿀 때만 입력)"
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="sk-ant-..."
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.label}>사용할 모델</Text>
          <View style={{ marginBottom: 12 }}>
            <Segmented
              options={CLAUDE_MODELS.map((m) => ({ value: m.id as string, label: m.id === 'claude-opus-5-5' ? 'Opus 5.5' : 'Sonnet 5.5' }))}
              value={model}
              onChange={setModel}
            />
            <Text style={[styles.sub, { fontSize: 12 }]}>{CLAUDE_MODELS.find((m) => m.id === model)?.label}</Text>
          </View>
          <Button
            title="Claude 설정 저장"
            disabled={!f.familyCode}
            loading={busy === 'claude'}
            onPress={() =>
              run('claude', async () => {
                const key = apiKey.trim() || f.claudeApiKey;
                if (key && !key.startsWith('sk-ant-')) throw new Error('Claude API 키는 sk-ant- 로 시작합니다.');
                await f.saveClaudeSettings(key, model);
                setApiKey('');
                Alert.alert('저장됨', '가족 모두에게 적용되었습니다.');
              })
            }
          />
          <View style={{ backgroundColor: C.warnBg, borderRadius: 10, padding: 10, marginTop: 12 }}>
            <Text style={{ color: C.warn, fontSize: 13, lineHeight: 19 }}>
              보안 안내: 키가 가족 데이터베이스에 저장되어 앱에서 직접 쓰입니다. 가족 코드를 아는 사람은 키를 볼 수 있으니 코드를 외부에
              공유하지 말고, Anthropic 콘솔에서 월 사용 한도를 꼭 걸어 두세요.
            </Text>
          </View>
        </Card>
        )}

        <Text style={[styles.sub, { textAlign: 'center', fontSize: 12 }]}>
          엄빠건강케어 v1.0 · 의료 판단은 반드시 의사·약사와 상의하세요.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
