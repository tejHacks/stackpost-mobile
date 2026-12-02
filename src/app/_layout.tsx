import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePalette } from '@/components/theme';

export default function RootLayout() {
  const c = usePalette();
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.accent,
          headerTitleStyle: { color: c.text },
          contentStyle: { backgroundColor: c.bg },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Stackpost' }} />
        <Stack.Screen name="compose" options={{ title: 'Write', presentation: 'modal' }} />
        <Stack.Screen name="post/[id]" options={{ title: 'Publish' }} />
        <Stack.Screen name="settings" options={{ title: 'Accounts' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
