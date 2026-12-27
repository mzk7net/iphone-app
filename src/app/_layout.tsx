import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { StoreProvider } from '../lib/store';
import { useTheme } from '../lib/theme';

export default function Layout() {
  const c = useTheme();
  return (
    <StoreProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.accent,
          headerTitleStyle: { color: c.text },
          headerShadowVisible: false,
          headerBackTitle: '戻る',
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: '戻る' }} />
        <Stack.Screen name="streamer/[id]" options={{ title: '' }} />
      </Stack>
      <StatusBar style="auto" />
    </StoreProvider>
  );
}
