import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { exportBackup, importBackup, parseBackup, type BackupFile, type ImportResult } from '@/data/backup';
import { AppError, type Db } from '@/data/types';

function fileName() {
  return `timer-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
}

/** Crea el archivo de respaldo y abre el menú de compartir (Drive, correo, WhatsApp…). */
export async function shareBackup(db: Db): Promise<void> {
  const data = await exportBackup(db);
  const text = JSON.stringify(data, null, 2);
  if (Platform.OS === 'web') {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    a.click();
    return;
  }
  const file = new File(Paths.cache, fileName());
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) {
    throw new AppError('Este teléfono no permite compartir archivos.', 'backup');
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar respaldo de TIMER', UTI: 'public.json' });
}

/** Abre el selector de archivos y valida el respaldo. Devuelve null si el usuario cancela. */
export async function pickBackup(): Promise<BackupFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (asset.size && asset.size > 20 * 1024 * 1024) {
    throw new AppError('El archivo es demasiado grande para ser un respaldo de TIMER.', 'backup');
  }
  let text: string;
  if (Platform.OS === 'web' && asset.file) {
    text = await asset.file.text();
  } else {
    text = await new File(asset.uri).text();
  }
  return parseBackup(text);
}

export function restoreBackup(db: Db, data: BackupFile, mode: 'merge' | 'replace'): Promise<ImportResult> {
  return importBackup(db, data, mode);
}
