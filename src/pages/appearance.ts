// Einstellungen → Darstellung: Farben, Chips, Layout. Änderungen wirken sofort (siehe theme.ts).
import { CATEGORIES } from '../data/items';
import { chipHtml, ROLES } from '../mentions';
import { navigate } from '../router';
import { getMembers } from '../store';
import {
  ACCENT_PRESETS,
  DEFAULT_CAT_COLORS,
  catColor,
  defaultPlayerColor,
  getAppearance,
  inkFor,
  normalizeHex,
  playerColor,
  resetAppearance,
  updateAppearance,
  type Appearance,
} from '../theme';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import { confirmDialog, toast } from '../ui/overlay';
import type { Page } from './shared';

export function appearancePage(): Page {
  const el = h('div', { class: 'page page--appearance' });
  // Offene Aufklappbereiche bleiben beim Neuaufbau offen.
  const open = { cats: false, players: false };

  const set = (patch: Partial<Appearance>) => {
    updateAppearance(patch);
    render();
  };

  const render = () => {
    const y = window.scrollY;
    el.innerHTML = '';
    const a = getAppearance();
    el.append(
      h('button', { class: 'link-btn back-link', onclick: () => navigate('/settings'), html: icon('chevronLeft', 'ico ico--xs') + 'Einstellungen' }),
      preview(),
      h('h2', { class: 'group-title' }, 'Farben'),
      h('div', { class: 'card settings-group' }, accentField(a), segField('Hintergrund', a.background, [['dark', 'Dunkel'], ['amoled', 'Extra dunkel / AMOLED']], (v) => set({ background: v }))),
      h('h2', { class: 'group-title' }, 'Chips und Erwähnungen'),
      h(
        'div',
        { class: 'card settings-group' },
        switchRow('Waffen farbig anzeigen', 'Farbe je Kategorie statt einfarbig in der Akzentfarbe', a.coloredItems, (v) => set({ coloredItems: v })),
        colorDetails(
          'Kategoriefarben anpassen',
          'cats',
          CATEGORIES.map((c) => ({
            label: h('span', null, c.label),
            value: catColor(c.id),
            changed: !!a.catColors[c.id],
            onPick: (v: string, done: boolean) => {
              updateAppearance({ catColors: { ...getAppearance().catColors, [c.id]: v } });
              if (done) render();
            },
            onReset: () => {
              const next = { ...getAppearance().catColors };
              delete next[c.id];
              set({ catColors: next });
            },
            fallback: DEFAULT_CAT_COLORS[c.id],
          })),
        ),
        switchRow('Spieler farbig anzeigen', 'Jeder Spieler und jede Rolle mit eigener Farbe', a.coloredPlayers, (v) => set({ coloredPlayers: v })),
        colorDetails('Spielerfarben anpassen', 'players', playerEntries(a)),
        switchRow('Waffensymbole in Chips anzeigen', 'Kleines Symbol vor dem Waffennamen', a.chipIcons, (v) => set({ chipIcons: v })),
      ),
      h('h2', { class: 'group-title' }, 'Layout'),
      h(
        'div',
        { class: 'card settings-group' },
        segField('Schriftgröße', a.fontSize, [['small', 'Klein'], ['normal', 'Normal'], ['large', 'Groß']], (v) => set({ fontSize: v })),
        segField('Dichte', a.density, [['compact', 'Kompakt'], ['normal', 'Normal'], ['comfy', 'Luftig']], (v) => set({ density: v })),
        segField('Eckenrundung', a.radius, [['square', 'Eckig'], ['medium', 'Mittel'], ['round', 'Rund']], (v) => set({ radius: v })),
        segField('Position des Menüs', a.menuSide, [['left', 'Links'], ['right', 'Rechts']], (v) => set({ menuSide: v })),
      ),
      h(
        'div',
        { class: 'card settings-group' },
        h(
          'button',
          { class: 'settings-row tappable is-danger', onclick: doReset },
          h('span', { class: 'settings-ico', html: icon('alert') }),
          h('span', { class: 'settings-text' }, h('strong', null, 'Auf Standard zurücksetzen'), h('small', null, 'Nur die Darstellung – deine Daten bleiben erhalten')),
        ),
      ),
    );
    window.scrollTo(0, y);
  };

  // --- Bausteine -------------------------------------------------------------

  const preview = () => {
    const sample = [
      chipHtml({ kind: 'role', id: 'player1', label: 'Player1' }, false),
      chipHtml({ kind: 'item', id: 'ak47', label: 'AK-47' }, false),
    ];
    return h(
      'section',
      { class: 'card ap-preview', 'aria-label': 'Vorschau' },
      h('h2', { class: 'card-label' }, 'Vorschau'),
      h(
        'div',
        { class: 'ap-preview-card' },
        h('strong', null, 'Beispiel-Strategie'),
        h('div', { class: 'rich', html: `${sample[0]} kauft eine ${sample[1]} und geht zuerst rein.` }),
      ),
      h('div', { class: 'ap-preview-row' }, h('button', { class: 'btn btn--primary', type: 'button', html: icon('plus') + 'Beispiel-Button' })),
    );
  };

  const accentField = (a: Appearance) => {
    const isPreset = ACCENT_PRESETS.some((p) => p.color === a.accent);
    const swatches = h('div', { class: 'ap-swatches', role: 'radiogroup', 'aria-label': 'Akzentfarbe' });
    for (const p of ACCENT_PRESETS) {
      swatches.append(
        h('button', {
          type: 'button',
          class: `swatch${a.accent === p.color ? ' is-active' : ''}`,
          style: `--sw:${p.color};--sw-ink:${inkFor(p.color)}`,
          'aria-label': p.name,
          title: p.name,
          role: 'radio',
          'aria-checked': String(a.accent === p.color),
          html: icon('check'),
          onclick: () => set({ accent: p.color }),
        }),
      );
    }
    const colorInput = h('input', { class: 'color-input', type: 'color', value: a.accent, 'aria-label': 'Eigene Farbe wählen' });
    swatches.append(
      h('button', {
        type: 'button',
        class: `swatch swatch--custom${!isPreset ? ' is-active' : ''}`,
        style: `--sw:${a.accent};--sw-ink:${inkFor(a.accent)}`,
        'aria-label': 'Eigene Farbe',
        title: 'Eigene Farbe',
        html: icon('check'),
        onclick: () => colorInput.click(),
      }),
    );
    const hexInput = h('input', {
      class: 'input',
      type: 'text',
      value: a.accent,
      maxLength: 7,
      placeholder: '#ff7a3d',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: false,
      'aria-label': 'Hex-Code',
      enterkeyhint: 'done',
    });
    const err = h('div', { class: 'field-error' });
    colorInput.addEventListener('input', () => {
      updateAppearance({ accent: colorInput.value.toLowerCase() });
      hexInput.value = colorInput.value.toLowerCase();
    });
    colorInput.addEventListener('change', () => set({ accent: colorInput.value.toLowerCase() }));
    const applyHex = () => {
      const v = normalizeHex(hexInput.value);
      if (!v) {
        err.textContent = 'Bitte einen gültigen Hex-Code eingeben, z. B. #4c8dff.';
        return;
      }
      err.textContent = '';
      if (v !== getAppearance().accent) set({ accent: v });
    };
    hexInput.addEventListener('change', applyHex);
    hexInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        hexInput.blur();
      }
    });
    hexInput.addEventListener('input', () => (err.textContent = ''));
    return h(
      'div',
      { class: 'ap-field' },
      h('span', { class: 'field-label' }, 'Akzentfarbe'),
      swatches,
      h('div', { class: 'ap-custom' }, colorInput, hexInput),
      err,
    );
  };

  function segField<T extends string>(label: string, value: T, options: [T, string][], onPick: (v: T) => void) {
    const seg = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label, style: `--cols:${options.length}` });
    for (const [v, text] of options) {
      seg.append(
        h(
          'button',
          {
            type: 'button',
            class: `seg${value === v ? ' is-active' : ''}`,
            role: 'radio',
            'aria-checked': String(value === v),
            onclick: () => value !== v && onPick(v),
          },
          text,
        ),
      );
    }
    return h('div', { class: 'ap-field' }, h('span', { class: 'field-label' }, label), seg);
  }

  const switchRow = (title: string, desc: string, on: boolean, onToggle: (v: boolean) => void) =>
    h(
      'button',
      { class: 'switch-row', type: 'button', role: 'switch', 'aria-checked': String(on), onclick: () => onToggle(!on) },
      h('span', { class: 'settings-text' }, h('strong', null, title), h('small', null, desc)),
      h('span', { class: `switch${on ? ' is-on' : ''}`, 'aria-hidden': 'true' }),
    );

  interface ColorEntry {
    label: HTMLElement;
    value: string;
    changed: boolean;
    fallback: string;
    onPick: (v: string, done: boolean) => void;
    onReset: () => void;
  }

  const colorDetails = (title: string, key: keyof typeof open, entries: ColorEntry[]) => {
    const details = h('details', { class: 'ap-sub', open: open[key] }, h('summary', null, title));
    details.addEventListener('toggle', () => (open[key] = details.open));
    const list = h('div', { class: 'ap-color-list' });
    for (const e of entries) {
      const input = h('input', { class: 'color-input', type: 'color', value: e.value, 'aria-label': 'Farbe wählen' });
      input.addEventListener('input', () => e.onPick(input.value.toLowerCase(), false));
      input.addEventListener('change', () => e.onPick(input.value.toLowerCase(), true));
      list.append(
        h(
          'div',
          { class: 'ap-color-row' },
          h('span', { class: 'ap-color-label' }, e.label),
          h('button', { class: 'link-btn', type: 'button', hidden: !e.changed, onclick: e.onReset }, 'Standard'),
          input,
        ),
      );
    }
    details.append(list);
    return details;
  };

  const playerEntries = (a: Appearance): ColorEntry[] => {
    const entry = (key: string, chip: string): ColorEntry => ({
      label: h('span', { html: chip }),
      value: playerColor(key),
      changed: !!a.playerColors[key],
      fallback: defaultPlayerColor(key),
      onPick: (v, done) => {
        updateAppearance({ playerColors: { ...getAppearance().playerColors, [key]: v } });
        if (done) render();
      },
      onReset: () => {
        const next = { ...getAppearance().playerColors };
        delete next[key];
        set({ playerColors: next });
      },
    });
    return [
      ...getMembers().map((m) => entry('member:' + m.id, chipHtml({ kind: 'member', id: m.id, label: m.name }, false))),
      ...ROLES.map((r) => entry('role:' + r.id, chipHtml({ kind: 'role', id: r.id, label: r.label }, false))),
    ];
  };

  const doReset = async () => {
    const ok = await confirmDialog({
      title: 'Darstellung zurücksetzen?',
      message: 'Farben, Chips und Layout werden auf den Standard gesetzt. Deine Strategien und dein Team bleiben unverändert.',
      confirmLabel: 'Zurücksetzen',
      danger: true,
    });
    if (!ok) return;
    resetAppearance();
    open.cats = open.players = false;
    render();
    toast('Darstellung zurückgesetzt', { kind: 'ok' });
  };

  render();
  return { title: 'Darstellung', el, update: render };
}
