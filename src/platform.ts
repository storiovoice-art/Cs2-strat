// Plattform-Anbindung (Android über Capacitor, sonst Browser-Fallback).
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();

export function onBackButton(handler: () => void) {
  if (!isNative) return;
  void App.addListener('backButton', handler);
}

export function exitApp() {
  if (isNative) void App.exitApp();
}

export function backupFileName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `strat-planner-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}.json`;
}

/** Speichert die Datei im öffentlichen Ordner „Dokumente/StratPlanner“. Liefert den Anzeigepfad. */
export async function saveToDocuments(fileName: string, content: string): Promise<string> {
  if (!isNative) {
    downloadInBrowser(fileName, content);
    return 'Downloads';
  }
  await Filesystem.writeFile({
    path: `StratPlanner/${fileName}`,
    data: content,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  return `Dokumente/StratPlanner/${fileName}`;
}

/** Öffnet das Teilen-Menü von Android (z. B. „In Drive speichern“, Messenger, Dateien). */
export async function shareFile(fileName: string, content: string): Promise<void> {
  if (!isNative) {
    downloadInBrowser(fileName, content);
    return;
  }
  const res = await Filesystem.writeFile({
    path: fileName,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: 'Strat Planner Backup', files: [res.uri], dialogTitle: 'Backup teilen oder speichern' });
}

function downloadInBrowser(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Öffnet die Dateiauswahl und liefert den Textinhalt der gewählten Datei. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Kein strenger Filter: manche Android-Dateimanager kennen den JSON-Typ nicht.
    input.accept = '.json,application/json,text/plain,application/octet-stream';
    input.style.display = 'none';
    let settled = false;
    const done = (v: string | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(v);
    };
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return done(null);
      if (file.size > 20 * 1024 * 1024) return done('__TOO_LARGE__');
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result ?? ''));
      reader.onerror = () => done(null);
      reader.readAsText(file);
    });
    input.addEventListener('cancel', () => done(null));
    document.body.appendChild(input);
    input.click();
  });
}
