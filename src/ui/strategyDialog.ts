// Pop-up zum Anlegen und Bearbeiten einer Strategie.
import { MAPS } from '../data/maps';
import { saveStrategy, type Side, type Strategy } from '../store';
import { h } from './dom';
import { createMentionEditor } from './mentionEditor';
import { confirmDialog, openDialog, toast } from './overlay';

export function openStrategyDialog(existing?: Strategy, onSaved?: (s: Strategy) => void) {
  let map: string | null = existing?.map ?? null;
  let side: Side | null = existing?.side ?? null;

  const nameInput = h('input', {
    class: 'input',
    type: 'text',
    maxLength: 80,
    placeholder: 'z. B. B-Split mit Fake A',
    value: existing?.name ?? '',
    autocomplete: 'off',
    enterkeyhint: 'next',
  });
  const nameError = h('div', { class: 'field-error' });

  // Map-Auswahl als waagerecht scrollbare Chips
  const mapRow = h('div', { class: 'pill-row', role: 'radiogroup', 'aria-label': 'Map' });
  const renderMaps = () => {
    mapRow.innerHTML = '';
    const opts = [{ id: null as string | null, name: 'Keine' }, ...MAPS];
    for (const m of opts) {
      mapRow.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: `pill${map === m.id ? ' is-active' : ''}`,
            role: 'radio',
            'aria-checked': String(map === m.id),
            onclick: () => {
              map = m.id;
              renderMaps();
            },
          },
          m.name,
        ),
      );
    }
  };
  renderMaps();
  // Gewählte Map ins Sichtfeld scrollen
  requestAnimationFrame(() => mapRow.querySelector('.is-active')?.scrollIntoView({ inline: 'center', block: 'nearest' }));

  const sideSeg = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Seite' });
  const renderSide = () => {
    sideSeg.innerHTML = '';
    const opts: { v: Side | null; label: string }[] = [
      { v: null, label: 'Keine' },
      { v: 'T', label: 'T' },
      { v: 'CT', label: 'CT' },
    ];
    for (const o of opts) {
      sideSeg.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: `seg${side === o.v ? ' is-active' : ''}${o.v ? ' seg--' + o.v.toLowerCase() : ''}`,
            role: 'radio',
            'aria-checked': String(side === o.v),
            onclick: () => {
              side = o.v;
              renderSide();
            },
          },
          o.label,
        ),
      );
    }
  };
  renderSide();

  const btnRow = h('div', { class: 'btn-row' });
  const footer = h('div', { class: 'foot-stack' }, btnRow);

  const editor = createMentionEditor({
    initial: existing?.desc ?? [],
    placeholder: 'Ablauf beschreiben … Tippe @ für Spieler und / für Waffen & Granaten.',
    suggestHost: footer,
  });

  const body = h(
    'div',
    { class: 'form' },
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Strategie-Name'), nameInput, nameError),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Map ', h('em', null, 'optional')), mapRow),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Seite ', h('em', null, 'optional')), sideSeg),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Strategie-Beschreibung'), editor.root),
  );

  const startState = JSON.stringify([existing?.name ?? '', map, side]);
  const isDirty = () => JSON.stringify([nameInput.value, map, side]) !== startState || editor.isDirty();

  const dlg = openDialog({
    title: existing ? 'Strategie bearbeiten' : 'Neue Strategie',
    body,
    footer,
    className: 'panel--form',
    beforeClose: async () => {
      if (!isDirty()) return true;
      return confirmDialog({
        title: 'Änderungen verwerfen?',
        message: 'Deine Eingaben gehen verloren.',
        confirmLabel: 'Verwerfen',
        cancelLabel: 'Weiter bearbeiten',
        danger: true,
      });
    },
    onClose: () => editor.destroy(),
  });

  const save = () => {
    const name = nameInput.value.trim();
    if (!name) {
      nameError.textContent = 'Bitte gib einen Namen ein.';
      nameInput.classList.add('has-error');
      nameInput.focus();
      return;
    }
    const s = saveStrategy({ id: existing?.id, name, desc: editor.getTokens(), map, side });
    dlg.close(true);
    toast(existing ? 'Strategie gespeichert' : 'Strategie angelegt', { kind: 'ok' });
    onSaved?.(s);
  };

  nameInput.addEventListener('input', () => {
    nameError.textContent = '';
    nameInput.classList.remove('has-error');
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nameInput.blur();
    }
  });

  btnRow.append(
    h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => dlg.close(false) }, 'Abbrechen'),
    h('button', { class: 'btn btn--primary', type: 'button', onclick: save }, 'Speichern'),
  );

  if (!existing) setTimeout(() => nameInput.focus(), 280);
}
