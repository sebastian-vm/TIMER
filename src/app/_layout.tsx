import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SystemUI from 'expo-system-ui';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { Logo } from '@/components/Logo';
import { Button, LoadingView, ToastHost } from '@/components/ui';
import { initAudio } from '@/services/audio';
import { initSpeech } from '@/services/speech';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const status = useApp((s) => s.status);
  const loadError = useApp((s) => s.loadError);
  const init = useApp((s) => s.init);
  const { c, name } = useTheme();

  useEffect(() => {
    void init();
    void initAudio();
    void initSpeech();
  }, [init]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.background).catch(() => {});
  }, [c.background]);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.background }}>
      <SafeAreaProvider>
        <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
        {status === 'ready' ? (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.background },
              animation: 'slide_from_right',
              gestureEnabled: true,
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="run" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="profile/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="history" />
          </Stack>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
            <Logo size={180} stroke={c.text} accent={c.accent} face={c.phase.prepare} />
            <Text style={{ color: c.text, fontSize: 34, fontWeight: '900', letterSpacing: 6 }}>TIMER</Text>
            {status === 'loading' ? (
              <LoadingView label="Preparando tus datos…" />
            ) : (
              <>
                <Text style={{ color: c.danger, textAlign: 'center', fontSize: 16 }}>{loadError}</Text>
                <Button label="Reintentar" onPress={() => void init()} />
              </>
            )}
          </View>
        )}
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
