import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Download, History, Mic, Upload, Volume2 } from 'lucide-react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { spacing } from '@/theme/colors';
import { LIMITS } from '@/domain/validation';
import type { BackupFile } from '@/data/backup';
import { NumberField } from '@/components/fields';
import { Button, Card, ConfirmDialog, SectionTitle, Segmented, SwitchRow } from '@/components/ui';
import { say } from '@/services/speech';
import { pickBackup, restoreBackup, shareBackup } from '@/services/backupIO';

export function SettingsPage() {
  const { c } = useTheme();
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const repos = useApp((s) => s.repos)!;
  const showToast = useApp((s) => s.showToast);
  const bump = useApp((s) => s.bumpProfiles);
  const init = useApp((s) => s.init);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);

  const testCountdown = () => {
    const n = settings.countdownFromSec;
    if (n === 0) {
      showToast('El conteo está desactivado (0).', 'info');
      return;
    }
    say(Array.from({ length: n }, (_, i) => String(n - i)).join(', '), { interrupt: true });
  };

  const toggleVoice = async (on: boolean) => {
    if (!on) {
      void update({ voiceCommands: false });
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        showToast('Este teléfono no tiene reconocimiento de voz disponible.', 'error');
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        showToast('Sin permiso de micrófono no se pueden usar comandos de voz.', 'error');
        if (!perm.canAskAgain && Platform.OS !== 'web') void Linking.openSettings();
        return;
      }
      void update({ voiceCommands: true });
      showToast('Comandos de voz activados.');
    } catch {
      showToast('No se pudo activar el micrófono.', 'error');
    }
  };

  const doExport = async () => {
    setBusy('export');
    try {
      await shareBackup(repos.db);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'No se pudo crear el respaldo.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const doPick = async () => {
    setBusy('import');
    try {
      const data = await pickBackup();
      if (data) setPending(data);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'No se pudo leer el archivo.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const doImport = async (mode: 'merge' | 'replace') => {
    const data = pending!;
    setPending(null);
    setBusy('import');
    try {
      const r = await restoreBackup(repos.db, data, mode);
      bump();
      if (mode === 'replace') await init();
      showToast(`Importados ${r.profilesAdded} perfiles y ${r.sessionsAdded} entrenamientos` +
        (r.profilesSkipped ? ` (${r.profilesSkipped} ya existían).` : '.'));
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'No se pudo importar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Ajustes</Text>

      <Card>
        <SectionTitle>Apariencia</SectionTitle>
        <Segmented
          value={settings.theme}
          onChange={(v) => void update({ theme: v })}
          options={[{ value: 'system', label: 'Sistema' }, { value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }]}
        />
      </Card>

      <Card>
        <SectionTitle>Conteo en voz alta</SectionTitle>
        <NumberField testID="settings-countdown" label="Empezar a contar faltando" suffix="seg" value={settings.countdownFromSec}
          onChange={(v) => void update({ countdownFromSec: v })} min={LIMITS.countdownFromSec.min} max={LIMITS.countdownFromSec.max} />
        <Text style={{ color: c.textMuted, fontSize: 13 }}>0 desactiva el conteo. Un perfil puede tener su propio valor.</Text>
        <SwitchRow label="Contar también en los descansos" value={settings.countdownInRest} onChange={(v) => void update({ countdownInRest: v })} />
        <SwitchRow label="Anunciar cada fase" hint='Dice "Trabajo", "Descanso"…' value={settings.announcePhases} onChange={(v) => void update({ announcePhases: v })} />
        <Button variant="secondary" label="Probar conteo" icon={<Volume2 color={c.text} size={20} />} onPress={testCountdown} />
      </Card>

      <Card>
        <SectionTitle>Comandos de voz</SectionTitle>
        <SwitchRow testID="settings-voice" label="Activar comandos de voz" hint='"Dale play" inicia o reanuda, "Detente" pausa y "Stop" termina.'
          value={settings.voiceCommands} onChange={(v) => void toggleVoice(v)} />
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
          <Mic color={c.textMuted} size={18} />
          <Text style={{ color: c.textMuted, fontSize: 13, flex: 1 }}>
            El micrófono solo escucha en la pantalla del reloj. El audio no se graba ni se guarda.
          </Text>
        </View>
      </Card>

      <Card>
        <SectionTitle>Avisos</SectionTitle>
        <SwitchRow label="Sonido al cambiar de fase" value={settings.sound} onChange={(v) => void update({ sound: v })} />
        <SwitchRow label="Vibración" value={settings.vibration} onChange={(v) => void update({ vibration: v })} />
      </Card>

      <Card>
        <SectionTitle>Datos</SectionTitle>
        <Button variant="secondary" label="Historial de entrenamientos" icon={<History color={c.text} size={20} />}
          onPress={() => router.push('/history')} />
        <Button variant="secondary" label="Crear respaldo" loading={busy === 'export'} disabled={!!busy}
          icon={<Upload color={c.text} size={20} />} onPress={() => void doExport()} />
        <Button variant="secondary" label="Restaurar respaldo" loading={busy === 'import'} disabled={!!busy}
          icon={<Download color={c.text} size={20} />} onPress={() => void doPick()} />
        <Text style={{ color: c.textMuted, fontSize: 13 }}>
          Tus datos se guardan solo en este teléfono. El respaldo es un archivo que puedes guardar en Drive o enviarte por correo.
        </Text>
      </Card>

      <View style={{ alignItems: 'center', paddingVertical: spacing.md, gap: 4 }}>
        <Text style={{ color: c.textMuted }}>TIMER v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12 }}>Sin cuentas, sin anuncios, sin recopilar datos personales.</Text>
      </View>

      <ConfirmDialog
        visible={!!pending}
        title="Restaurar respaldo"
        message={`El archivo tiene ${pending?.profiles.length ?? 0} perfiles y ${pending?.sessions.length ?? 0} entrenamientos.\n\n"Agregar" conserva lo que tienes y suma lo nuevo. "Reemplazar todo" borra tus datos actuales y no se puede deshacer.`}
        confirmLabel="Agregar a mis datos"
        extraAction={{ label: 'Reemplazar todo', onPress: () => void doImport('replace') }}
        onConfirm={() => void doImport('merge')}
        onCancel={() => setPending(null)}
      />
    </ScrollView>
  );
}


const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '900' },
});
