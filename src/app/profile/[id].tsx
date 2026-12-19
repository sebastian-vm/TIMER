import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, X } from 'lucide-react-native';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { spacing } from '@/theme/colors';
import { DEFAULT_CONFIG, LIMITS, tagNameSchema, type FieldErrors } from '@/domain/validation';
import { ValidationError } from '@/data/profilesRepo';
import { DurationField, ExerciseListField, NumberField } from '@/components/fields';
import { Button, Card, Chip, ConfirmDialog, IconButton, Input, LoadingView, SectionTitle, SwitchRow } from '@/components/ui';

interface Form {
  name: string;
  rounds: number;
  setsPerRound: number;
  workSec: number;
  restSetSec: number;
  restRoundSec: number;
  prepareSec: number;
  exercises: string[];
  useOwnCountdown: boolean;
  countdownFromSec: number;
  isFavorite: boolean;
  tags: string[];
}

export default function ProfileEditor() {
  const { id, fromConfig } = useLocalSearchParams<{ id: string; fromConfig?: string }>();
  const isNew = id === 'new';
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const repos = useApp((s) => s.repos)!;
  const config = useApp((s) => s.config);
  const defaultCountdown = useApp((s) => s.settings.countdownFromSec);
  const bump = useApp((s) => s.bumpProfiles);
  const showToast = useApp((s) => s.showToast);
  const loadProfile = useApp((s) => s.loadProfile);
  const loaded = useApp((s) => s.loadedProfile);

  const [form, setForm] = useState<Form | null>(() =>
    isNew
      ? { name: '', ...(fromConfig ? config : DEFAULT_CONFIG), exercises: (fromConfig ? config.exercises : undefined) ?? [], useOwnCountdown: false, countdownFromSec: defaultCountdown, isFavorite: false, tags: [] }
      : null,
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [tagText, setTagText] = useState('');
  const [tagError, setTagError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (isNew) return;
    repos.profiles.get(id).then((p) => {
      if (!p) {
        setNotFound(true);
        return;
      }
      setForm({
        name: p.name, rounds: p.rounds, setsPerRound: p.setsPerRound, workSec: p.workSec, restSetSec: p.restSetSec,
        restRoundSec: p.restRoundSec, prepareSec: p.prepareSec, exercises: p.exercises, useOwnCountdown: p.countdownFromSec !== null,
        countdownFromSec: p.countdownFromSec ?? defaultCountdown, isFavorite: p.isFavorite, tags: p.tags,
      });
    }).catch(() => setNotFound(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (notFound) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>Este perfil ya no existe.</Text>
        <Button label="Volver" onPress={close} />
      </View>
    );
  }
  if (!form) return <View style={[styles.center, { backgroundColor: c.background }]}><LoadingView /></View>;

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => {
    setErrors((e) => ({ ...e, [k]: undefined }));
    setForm((f) => (f ? { ...f, [k]: v } : f));
  };

  const addTag = () => {
    const r = tagNameSchema.safeParse(tagText);
    if (!r.success) {
      setTagError(r.error.issues[0].message);
      return;
    }
    if (form.tags.some((t) => t.toLowerCase() === r.data.toLowerCase())) {
      setTagError('Esa etiqueta ya está agregada.');
      return;
    }
    if (form.tags.length >= 10) {
      setTagError('Máximo 10 etiquetas.');
      return;
    }
    set('tags')([...form.tags, r.data]);
    setTagText('');
    setTagError(undefined);
  };

  const save = async () => {
    setSaving(true);
    const input = {
      name: form.name, rounds: form.rounds, setsPerRound: form.setsPerRound, workSec: form.workSec,
      restSetSec: form.restSetSec, restRoundSec: form.restRoundSec, prepareSec: form.prepareSec, exercises: form.exercises,
      countdownFromSec: form.useOwnCountdown ? form.countdownFromSec : null, isFavorite: form.isFavorite, tags: form.tags,
    };
    try {
      const p = isNew ? await repos.profiles.create(input) : await repos.profiles.update(id, input);
      bump();
      // Si se guardó desde la pantalla Timer (o es el perfil cargado), queda cargado allí.
      if (fromConfig || loaded?.id === p.id) {
        loadProfile({ id: p.id, name: p.name, countdownFromSec: p.countdownFromSec }, {
          rounds: p.rounds, setsPerRound: p.setsPerRound, workSec: p.workSec, restSetSec: p.restSetSec,
          restRoundSec: p.restRoundSec, prepareSec: p.prepareSec, exercises: p.exercises,
        });
      }
      showToast(isNew ? `Perfil "${p.name}" guardado.` : 'Cambios guardados.');
      close();
    } catch (e) {
      if (e instanceof ValidationError) {
        setErrors(e.fields);
        showToast('Revisa los campos marcados en rojo.', 'error');
      } else {
        showToast(e instanceof Error ? e.message : 'No se pudo guardar.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    try {
      await repos.profiles.remove(id);
      bump();
      showToast('Perfil eliminado.');
      close();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'No se pudo eliminar.', 'error');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, borderBottomColor: c.border }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{isNew ? 'Nuevo perfil' : 'Editar perfil'}</Text>
          <IconButton label="Cerrar sin guardar" onPress={close}><X color={c.text} size={26} /></IconButton>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Input testID="profile-name" label="Nombre" placeholder="Ej. Tabata piernas" value={form.name}
            onChangeText={set('name')} maxLength={LIMITS.name.max} error={errors.name} autoFocus={isNew} />
          <SwitchRow label="Favorito" hint="Aparece primero en la lista" value={form.isFavorite} onChange={set('isFavorite')} />
        </Card>
        <Card>
          <SectionTitle>Estructura y tiempos</SectionTitle>
          <NumberField label="Rondas" value={form.rounds} onChange={set('rounds')} min={LIMITS.rounds.min} max={LIMITS.rounds.max} error={errors.rounds} />
          <NumberField label="Ejercicios por ronda" value={form.setsPerRound} onChange={set('setsPerRound')} min={LIMITS.setsPerRound.min} max={LIMITS.setsPerRound.max} error={errors.setsPerRound} />
          <DurationField label="Tiempo ejercicio" valueSec={form.workSec} onChange={set('workSec')} min={LIMITS.workSec.min} max={LIMITS.workSec.max} error={errors.workSec} />
          <DurationField label="Descanso entre ejercicios" valueSec={form.restSetSec} onChange={set('restSetSec')} min={LIMITS.restSetSec.min} max={LIMITS.restSetSec.max} error={errors.restSetSec} />
          <DurationField label="Descanso entre rondas" valueSec={form.restRoundSec} onChange={set('restRoundSec')} min={LIMITS.restRoundSec.min} max={LIMITS.restRoundSec.max} error={errors.restRoundSec} />
          <DurationField label="Preparación" valueSec={form.prepareSec} onChange={set('prepareSec')} min={LIMITS.prepareSec.min} max={LIMITS.prepareSec.max} error={errors.prepareSec} />
        </Card>
        <Card>
          <SectionTitle>Lista de ejercicios</SectionTitle>
          <ExerciseListField value={form.exercises} error={errors.exercises} perRound={form.setsPerRound}
            onChange={(list) => {
              setErrors((e) => ({ ...e, exercises: undefined }));
              setForm((f) => (f ? { ...f, exercises: list, setsPerRound: Math.max(f.setsPerRound, list.length) } : f));
            }} />
        </Card>
        <Card>
          <SectionTitle>Conteo en voz alta</SectionTitle>
          <SwitchRow label="Conteo propio para este perfil" hint={`Si está apagado usa el de Ajustes (${defaultCountdown} s)`}
            value={form.useOwnCountdown} onChange={set('useOwnCountdown')} />
          {form.useOwnCountdown ? (
            <NumberField label="Empezar a contar en" suffix="seg" value={form.countdownFromSec} onChange={set('countdownFromSec')}
              min={LIMITS.countdownFromSec.min} max={LIMITS.countdownFromSec.max} error={errors.countdownFromSec} />
          ) : null}
        </Card>
        <Card>
          <SectionTitle>Etiquetas</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {form.tags.length === 0 ? <Text style={{ color: c.textMuted }}>Sin etiquetas. Ej.: Piernas, HIIT.</Text> : null}
            {form.tags.map((t) => (
              <Chip key={t} label={t} onRemove={() => set('tags')(form.tags.filter((x) => x !== t))} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Input label="Nueva etiqueta" value={tagText} onChangeText={(t) => { setTagText(t); setTagError(undefined); }}
                maxLength={LIMITS.tag.max} onSubmitEditing={addTag} returnKeyType="done" error={tagError ?? errors.tags} />
            </View>
            <Button variant="secondary" label="Agregar" onPress={addTag} style={{ marginTop: 28 }} />
          </View>
        </Card>
        <Button testID="profile-save" big label={isNew ? 'Guardar perfil' : 'Guardar cambios'} loading={saving} onPress={() => void save()} />
        <Button variant="ghost" label="Cancelar" onPress={close} />
        {!isNew ? (
          <Button variant="danger" label="Eliminar perfil" icon={<Trash2 color="#FFFFFF" size={20} />} onPress={() => setConfirmDelete(true)} />
        ) : null}
      </ScrollView>
      <ConfirmDialog
        visible={confirmDelete}
        title="¿Eliminar perfil?"
        message={`Se eliminará "${form.name}". Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  header: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm, borderBottomWidth: 1 },
  grabber: { width: 44, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: spacing.sm },
  title: { flex: 1, fontSize: 24, fontWeight: '900' },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
});
