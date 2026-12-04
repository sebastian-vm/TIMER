import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListChecks, Settings, Timer } from 'lucide-react-native';
import { Pager, type PagerHandle } from '@/components/Pager';
import { useTheme } from '@/theme/useTheme';
import { TimerPage } from '@/components/pages/TimerPage';
import { ProfilesPage } from '@/components/pages/ProfilesPage';
import { SettingsPage } from '@/components/pages/SettingsPage';

const TABS = [
  { key: 'profiles', label: 'Perfiles', Icon: ListChecks },
  { key: 'timer', label: 'Timer', Icon: Timer },
  { key: 'settings', label: 'Ajustes', Icon: Settings },
] as const;

export default function Home() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pager = useRef<PagerHandle>(null);
  const [page, setPage] = useState(1);
  const go = (i: number) => {
    setPage(i);
    pager.current?.setPage(i);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
      <Pager ref={pager} initialPage={1} onPageSelected={setPage}>
        <ProfilesPage active={page === 0} onLoaded={() => go(1)} />
        <TimerPage />
        <SettingsPage />
      </Pager>
      <View
        accessibilityRole="tablist"
        style={[styles.bar, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, 8) }]}
      >
        {TABS.map((t, i) => {
          const on = i === page;
          const color = on ? c.accent : c.textMuted;
          return (
            <Pressable
              key={t.key}
              testID={`tab-${t.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
              onPress={() => go(i)}
              style={styles.tab}
            >
              <t.Icon color={color} size={26} strokeWidth={on ? 2.6 : 2} />
              <Text style={{ color, fontSize: 12, fontWeight: on ? '800' : '600' }}>{t.label}</Text>
              <View style={[styles.dot, { backgroundColor: on ? c.accent : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
});
