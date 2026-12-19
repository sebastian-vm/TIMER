import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Copy, Pencil, Play, Plus, Search, Star, Trash2 } from 'lucide-react-native';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { radius, spacing } from '@/theme/colors';
import type { Profile } from '@/data/types';
import { buildPhases, totalDurationMs } from '@/domain/timerEngine';
import { formatClock, formatDurationHuman } from '@/domain/format';
import { Button, Chip, ConfirmDialog, IconButton, Input, LoadingView } from '@/components/ui';

export function ProfilesPage({ active, onLoaded }: { active: boolean; onLoaded: () => void }) {
  const { c } = useTheme();
  const repos = useApp((s) => s.repos)!;
  const version = useApp((s) => s.profilesVersion);
  const bump = useApp((s) => s.bumpProfiles);
  const loadProfile = useApp((s) => s.loadProfile);
  const startRun = useApp((s) => s.startRun);
  const showToast = useApp((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [favorites, setFavorites] = useState(false);
  const [items, setItems] = useState<Profile[] | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Profile | null>(null);

  const [reload, setReload] = useState(0);
  const load = useCallback(() => setReload((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    Promise.all([repos.profiles.list({ search, tag, favoritesOnly: favorites }), repos.profiles.listTags()])
      .then(([list, allTags]) => {
        if (!alive) return;
        setItems(list);
        setTags(allTags);
        setError(null);
        if (tag && !allTags.some((t) => t.toLowerCase() === tag.toLowerCase())) setTag(null);
      })
      .catch(() => alive && setError('No se pudieron cargar los perfiles. Toca para reintentar.'));
    return () => {
      alive = false;
    };
  }, [repos, search, tag, favorites, version, active, reload]);

  const use = (p: Profile, start: boolean) => {
    const config = {
      rounds: p.rounds, setsPerRound: p.setsPerRound, workSec: p.workSec, restSetSec: p.restSetSec,
      restRoundSec: p.restRoundSec, prepareSec: p.prepareSec, exercises: p.exercises,
    };
    const info = { id: p.id, name: p.name, countdownFromSec: p.countdownFromSec };
    loadProfile(info, config);
    if (start) {
      startRun({ config, profileId: p.id, profileName: p.name, countdownFromSec: p.countdownFromSec });
      router.push('/run');
    } else {
      showToast(`Perfil "${p.name}" cargado.`, 'info');
      onLoaded();
    }
  };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      bump();
      showToast(ok);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ocurrió un error.', 'error');
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Perfiles</Text>
        <View>
          <Input
            testID="profiles-search"
            label="Buscar"
            placeholder="Nombre del perfil"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            style={{ paddingLeft: 44 }}
          />
          <View pointerEvents="none" style={styles.searchIcon}>
            <Search color={c.textMuted} size={20} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label="Todos" active={!favorites && !tag} onPress={() => { setFavorites(false); setTag(null); }} />
          <Chip label="★ Favoritos" active={favorites} onPress={() => setFavorites((f) => !f)} />
          {tags.map((t) => (
            <Chip key={t} label={t} active={tag === t} onPress={() => setTag(tag === t ? null : t)} />
          ))}
        </ScrollView>
      </View>

      {error ? (
        <Pressable onPress={() => void load()} style={{ padding: spacing.lg }}>
          <Text style={{ color: c.danger, textAlign: 'center' }}>{error}</Text>
        </Pressable>
      ) : items === null ? (
        <LoadingView label="Cargando perfiles…" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={{ alignItems: 'center', padding: spacing.xl, gap: spacing.sm }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>
                {search || tag || favorites ? 'Sin resultados' : 'Aún no tienes perfiles'}
              </Text>
              <Text style={{ color: c.textMuted, textAlign: 'center' }}>
                {search || tag || favorites
                  ? 'Prueba con otro nombre o quita los filtros.'
                  : 'Guarda tus rutinas favoritas para iniciarlas con un toque.'}
              </Text>
            </View>
          }
          renderItem={({ item: p }) => {
            const total = totalDurationMs(buildPhases(p)) / 1000;
            return (
              <Pressable
                testID={`profile-${p.name}`}
                accessibilityRole="button"
                accessibilityLabel={`Cargar perfil ${p.name}`}
                onPress={() => use(p, false)}
                style={({ pressed }) => [styles.item, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.85 : 1 }]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <IconButton label={p.isFavorite ? 'Quitar de favoritos' : 'Marcar como favorito'} size={40}
                    onPress={() => void run(() => repos.profiles.toggleFavorite(p.id), p.isFavorite ? 'Quitado de favoritos.' : 'Agregado a favoritos.')}>
                    <Star color={p.isFavorite ? c.phase.prepare : c.textMuted} fill={p.isFavorite ? c.phase.prepare : 'transparent'} size={22} />
                  </IconButton>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ color: c.textMuted, fontSize: 13 }}>
                      {p.rounds} rondas × {p.setsPerRound} ejercicios · {formatClock(p.workSec)} / {formatClock(p.restSetSec)} · {formatDurationHuman(total)}
                    </Text>
                  </View>
                  <IconButton testID={`play-${p.name}`} label={`Iniciar ${p.name}`} color={c.accent} onPress={() => use(p, true)}>
                    <Play color={c.onAccent} fill={c.onAccent} size={20} />
                  </IconButton>
                </View>
                <View style={styles.itemFooter}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                    {p.tags.map((t) => (
                      <Text key={t} style={[styles.tag, { color: c.textMuted, borderColor: c.border }]}>{t}</Text>
                    ))}
                  </View>
                  <IconButton label={`Editar ${p.name}`} size={40}
                    onPress={() => router.push({ pathname: '/profile/[id]', params: { id: p.id } })}>
                    <Pencil color={c.text} size={20} />
                  </IconButton>
                  <IconButton label={`Duplicar ${p.name}`} size={40}
                    onPress={() => void run(() => repos.profiles.duplicate(p.id), 'Perfil duplicado.')}>
                    <Copy color={c.text} size={20} />
                  </IconButton>
                  <IconButton testID={`delete-${p.name}`} label={`Eliminar ${p.name}`} size={40} onPress={() => setToDelete(p)}>
                    <Trash2 color={c.danger} size={20} />
                  </IconButton>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <View style={styles.fab}>
        <Button testID="btn-new-profile" label="Nuevo perfil" icon={<Plus color={c.onAccent} size={22} />}
          onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'new' } })} />
      </View>

      <ConfirmDialog
        visible={!!toDelete}
        title="¿Eliminar perfil?"
        message={`Se eliminará "${toDelete?.name}". Esta acción no se puede deshacer. Tu historial de entrenamientos se conserva.`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const p = toDelete!;
          setToDelete(null);
          void run(() => repos.profiles.remove(p.id), 'Perfil eliminado.');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { padding: spacing.md, paddingBottom: 0, gap: spacing.sm },
  title: { fontSize: 28, fontWeight: '900' },
  searchIcon: { position: 'absolute', left: 14, bottom: 15 },
  item: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.sm, paddingLeft: spacing.xs, gap: 2 },
  itemFooter: { flexDirection: 'row', alignItems: 'center', paddingLeft: 48 },
  tag: { fontSize: 12, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  fab: { position: 'absolute', right: spacing.md, bottom: spacing.md },
});
