import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { C } from '../components/ui';
import { FamilyProvider } from '../lib/family';

const icon = (emoji: string) => () => <Text style={{ fontSize: 22 }}>{emoji}</Text>;

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FamilyProvider>
        <StatusBar style="dark" />
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
          }}
        >
          <Tabs.Screen name="index" options={{ title: '엄마', tabBarIcon: icon('👩'), tabBarActiveTintColor: C.mom }} />
          <Tabs.Screen name="dad" options={{ title: '아빠', tabBarIcon: icon('👨'), tabBarActiveTintColor: C.dad }} />
          <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: icon('⚙️'), tabBarActiveTintColor: C.primary }} />
        </Tabs>
      </FamilyProvider>
    </SafeAreaProvider>
  );
}
