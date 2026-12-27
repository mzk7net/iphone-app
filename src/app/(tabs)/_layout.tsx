import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';

import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function TabLayout() {
  const c = useTheme();
  const { live } = useStore();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTitleStyle: { color: c.text, fontSize: 20, fontWeight: '700' },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        sceneStyle: { backgroundColor: c.bg },
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.sub,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: '配信予定', tabBarLabel: '予定', tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" color={String(color)} size={size} /> }}
      />
      <Tabs.Screen
        name="live"
        options={{
          title: '配信中',
          tabBarBadge: live.length || undefined,
          tabBarBadgeStyle: { backgroundColor: c.live, color: c.bg },
          tabBarIcon: ({ color, size }) => <Ionicons name="radio-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="streamers"
        options={{ title: '配信者', tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={String(color)} size={size} /> }}
      />
    </Tabs>
  );
}
