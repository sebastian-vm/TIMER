import { useCallback, useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, CheckCircle2, CircleStop, Trash2 } from 'lucide-react-native';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { radius, spacing } from '@/theme/colors';
import type { WorkoutSession } from '@/data/types';
import { formatDurationHuman } from '@/domain/format';
import { Button, Chip, ConfirmDialog, IconButton, LoadingView } from '@/components/ui';

type StatusFilter = 'all' | 'completed' | 'stopped';

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('es', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function HistoryScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const repos = useApp((s) => s.repos)!;
  const showToast = useApp((s) => s.showToast);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [profile, setProfile] = useState<string | null>(null);
  const [items, setItems] = useState<WorkoutSession[] | null>(null);
  const [profiles, setProfiles] = useState<{ id: string; name: string }[]>([]);
  const [toDelete, setToDelete] = useState<WorkoutSession | 'all' | null>(null);

  const [reload, setReload] = useState(0);
  const load = useCallback(() => setReload((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    Promise.all([
      repos.sessions.list({ status: status === 'all' ? undefined : status, profileId: profile }),
      repos.profiles.list(),
    ])
      .then(([list, ps]) => {
        if (!alive) return;
        setItems(list);
        setProfiles(ps.map((p) => ({ id: p.id, name: p.name })));
      })
      .catch(() => {
        if (!alive) return;
        showToast('No se pudo cargar el historial.', 'error');
        setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [repos, status, profile, showToast, reload]);

  const confirm = async () => {
    const target = toDelete;
    setToDelete(null);
    try {
      if (target === 'all') await repos.sessions.clear();
      else if (target) await repos.sessions.remove(target.id);
      showToast(target === 'all' ? 'Historial borrado.' : 'Entrenamiento eliminado.');
      void load();
    } catch {
      showToast('No se pudo eliminar.', 'error');
    }
  };

  const totalWork = (items ?? []).reduce((a, s) => a + s.workTotalSec, 0);

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}>
      <View style={styles.header}>
        <IconButton label="Volver" onPress={() => router.back()}><ArrowLeft color={c.text} size={26} /></IconButton>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Historial</Text>
      </View>
      <View style={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label="Todos" active={status === 'all'} onPress={() => setStatus('all')} />
          <Chip label="Completados" active={status === 'completed'} onPress={() => setStatus('completed')} />
          <Chip label="Detenidos" active={status === 'stopped'} onPress={() => setStatus('stopped')} />
        </ScrollView>
        {profiles.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            <Chip label="Todos los perfiles" active={!profile} onPress={() => setProfile(null)} />
            {profiles.map((p) => (
              <Chip key={p.id} label={p.name} active={profile === p.id} onPress={() => setProfile(profile === p.id ? null : p.id)} />
            ))}
          </ScrollView>
        ) : null}
        {items?.length ? (
          <Text style={{ color: c.textMuted }}>
            {items.length} entrenamientos · {formatDurationHuman(totalWork)} de trabajo
          </Text>
        ) : null}
      </View>
      {items === null ? (
        <LoadingView label="Cargando historial…" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: insets.bottom + 32 }}
          ListEmptyComponent={
            <Text style={{ color: c.textMuted, textAlign: 'center', padding: spacing.xl }}>
              Aún no hay entrenamientos aquí. Se guardan solos al terminar o detener una rutina.
            </Text>
          }
          renderItem={({ item: s }) => (
            <View style={[styles.item, { backgroundColor: c.surface, borderColor: c.border }]}>
              {s.status === 'completed'
                ? <CheckCircle2 color={c.success} size={26} />
                : <CircleStop color={c.phase.prepare} size={26} />}
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{s.profileName}</Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>
                  {formatDate(s.startedAt)} · {s.status === 'completed' ? 'Completado' : 'Detenido'}
                </Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>
                  {s.roundsDone} rondas · {s.setsDone} ejercicios · {formatDurationHuman(s.workTotalSec)} de trabajo
                </Text>
              </View>
              <IconButton label="Eliminar entrenamiento" size={40} onPress={() => setToDelete(s)}>
                <Trash2 color={c.danger} size={20} />
              </IconButton>
            </View>
          )}
          ListFooterComponent={
            items.length ? <Button variant="ghost" label="Borrar todo el historial" onPress={() => setToDelete('all')} /> : undefined
          }
        />
      )}
      <ConfirmDialog
        visible={!!toDelete}
        title={toDelete === 'all' ? '¿Borrar todo el historial?' : '¿Eliminar entrenamiento?'}
        message={toDelete === 'all'
          ? 'Se borrarán todos los entrenamientos guardados. Tus perfiles no se tocan. No se puede deshacer.'
          : 'Este registro se eliminará y no se puede deshacer.'}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => void confirm()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, gap: spacing.xs },
  title: { fontSize: 26, fontWeight: '900' },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
});
