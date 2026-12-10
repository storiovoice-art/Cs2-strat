// Einstellungen: Backup exportieren/importieren, alles löschen.
import { backupFileName, isNative, pickTextFile, saveToDocuments, shareFile } from '../platform';
import { navigate } from '../router';
import { clearAll, exportJson, getMembers, getMeta, getStrategies, importData, markExported, parseBackup } from '../store';
import { fullDate, h } from '../ui/dom';
import { icon } from '../ui/icons';
import { choiceDialog, confirmDialog, toast } from '../ui/overlay';
import type { Page } from './shared';

declare const __APP_VERSION__: string;

export function settingsPage(): Page {
  const el = h('div', { class: 'page page--settings' });

  const render = () => {
    el.innerHTML = '';
    const meta = getMeta();
    el.append(
      h('h2', { class: 'group-title' }, 'Darstellung'),
      h(
        'div',
        { class: 'card settings-group' },
        row('palette', 'Darstellung', 'Farben, Chips, Schriftgröße und Layout anpassen', () => navigate('/settings/appearance')),
      ),
      h('h2', { class: 'group-title' }, 'Daten sichern'),
      h(
        'div',
        { class: 'card settings-group' },
        row('download', 'Backup exportieren', 'Alle Strategien und das Team als Datei speichern', doExport),
        row('upload', 'Backup importieren', 'Daten aus einer Backup-Datei laden', doImport),
      ),
      h(
        'p',
        { class: 'muted small settings-note' },
        meta.lastExport ? `Letztes Backup: ${fullDate(meta.lastExport)}` : 'Noch kein Backup erstellt. Tipp: Sichere regelmäßig, z. B. vor einem Handywechsel.',
      ),
      h('h2', { class: 'group-title' }, 'Speicher'),
      h(
        'div',
        { class: 'card settings-group' },
        h(
          'div',
          { class: 'settings-stats' },
          statBox(getStrategies().length, 'Strategien'),
          statBox(getMembers().length, 'Mitglieder'),
        ),
        h('p', { class: 'muted small pad' }, 'Alle Daten liegen nur auf diesem Gerät. Es gibt kein Konto und keinen Server.'),
      ),
      h('h2', { class: 'group-title group-title--danger' }, 'Gefahrenzone'),
      h('div', { class: 'card settings-group' }, row('trash', 'Alles löschen', 'Entfernt alle Strategien und Teammitglieder', doClear, true)),
      h(
        'div',
        { class: 'about' },
        h('div', { class: 'about-logo', html: icon('crosshair') }),
        h('strong', null, 'Strat Planner'),
        h('span', null, `Version ${__APP_VERSION__}`),
        h('span', { class: 'muted small' }, 'Fan-Projekt, nicht mit Valve verbunden. Alle Symbole selbst gezeichnet.'),
      ),
    );
  };

  render();
  return { title: 'Einstellungen', el, update: render };
}

function row(ico: string, title: string, desc: string, onClick: () => void, danger = false) {
  return h(
    'button',
    { class: `settings-row tappable${danger ? ' is-danger' : ''}`, onclick: onClick },
    h('span', { class: 'settings-ico', html: icon(ico) }),
    h('span', { class: 'settings-text' }, h('strong', null, title), h('small', null, desc)),
    h('span', { class: 'hint-chev', html: icon('chevronRight') }),
  );
}

function statBox(n: number, label: string) {
  return h('div', { class: 'stat stat--flat' }, h('strong', null, String(n)), h('span', null, label));
}

async function doExport() {
  const json = exportJson();
  const name = backupFileName();
  if (!isNative) {
    await saveToDocuments(name, json);
    markExported();
    toast('Backup heruntergeladen', { kind: 'ok' });
    return;
  }
  const choice = await choiceDialog({
    title: 'Backup exportieren',
    choices: [
      { value: 'docs', label: 'Auf dem Gerät speichern', desc: 'Ordner „Dokumente/StratPlanner“', icon: 'folder' },
      { value: 'share', label: 'Teilen …', desc: 'z. B. Google Drive, E-Mail oder Messenger', icon: 'share' },
    ],
  });
  if (!choice) return;
  try {
    if (choice === 'docs') {
      const where = await saveToDocuments(name, json);
      markExported();
      toast(`Gespeichert: ${where}`, { kind: 'ok', duration: 5000 });
    } else {
      await shareFile(name, json);
      markExported();
    }
  } catch (e) {
    console.error(e);
    const msg = String((e as Error)?.message ?? e);
    if (/cancel/i.test(msg)) return;
    if (choice === 'docs') {
      toast('Speichern im Ordner nicht möglich – bitte „Teilen“ verwenden.', { kind: 'error', duration: 5000 });
    } else {
      toast('Teilen fehlgeschlagen.', { kind: 'error' });
    }
  }
}

async function doImport() {
  const text = await pickTextFile();
  if (text === null) return;
  if (text === '__TOO_LARGE__') {
    toast('Die Datei ist zu groß.', { kind: 'error' });
    return;
  }
  let incoming;
  try {
    incoming = parseBackup(text);
  } catch (e) {
    toast((e as Error).message, { kind: 'error', duration: 5000 });
    return;
  }
  const mode = await choiceDialog<'merge' | 'replace'>({
    title: 'Backup importieren',
    message: `Gefunden: ${incoming.strategies.length} Strategien und ${incoming.members.length} Teammitglieder.`,
    choices: [
      { value: 'merge', label: 'Zusammenführen', desc: 'Vorhandene Daten behalten und ergänzen', icon: 'copy' },
      { value: 'replace', label: 'Ersetzen', desc: 'Aktuelle Daten werden überschrieben', icon: 'alert', danger: true },
    ],
  });
  if (!mode) return;
  if (mode === 'replace') {
    const ok = await confirmDialog({
      title: 'Daten ersetzen?',
      message: 'Alle aktuellen Strategien und Teammitglieder werden durch das Backup ersetzt.',
      confirmLabel: 'Ersetzen',
      danger: true,
    });
    if (!ok) return;
  }
  importData(incoming, mode);
  toast('Backup importiert', { kind: 'ok' });
}

async function doClear() {
  const ok = await confirmDialog({
    title: 'Wirklich alles löschen?',
    message: 'Alle Strategien und Teammitglieder werden unwiderruflich gelöscht. Erstelle vorher am besten ein Backup.',
    confirmLabel: 'Weiter',
    danger: true,
  });
  if (!ok) return;
  const sure = await confirmDialog({
    title: 'Letzte Bestätigung',
    message: 'Dieser Schritt kann nicht rückgängig gemacht werden.',
    confirmLabel: 'Endgültig löschen',
    danger: true,
  });
  if (!sure) return;
  clearAll();
  toast('Alle Daten gelöscht');
}
