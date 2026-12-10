// Phasen-Bereich im Strategie-Pop-up: Leiste mit Phasen, Hinzufügen, Umbenennen,
// Duplizieren, Verschieben und Löschen. Jede Phase hat einen eigenen Erwähnungs-Editor,
// damit beim Wechseln keine Eingaben verloren gehen.
import { DEFAULT_PHASE_NAME, PHASE_PRESETS, uid, type Phase, type PhaseMapState, type Token } from '../store';
import { h } from './dom';
import { icon } from './icons';
import { createMentionEditor, type MentionEditor } from './mentionEditor';
import { confirmDialog, openDialog, toast } from './overlay';

interface PhaseDraft {
  id: string;
  name: string;
  editor: MentionEditor;
  /** Unverändert weitergereicht (für den späteren Map-Editor). */
  mapState?: PhaseMapState;
}

export interface PhaseEditor {
  root: HTMLElement;
  getPhases(): Omit<Phase, 'order'>[];
  isDirty(): boolean;
  destroy(): void;
}

const PLACEHOLDER = 'Ablauf beschreiben … Tippe @ für Spieler und / für Waffen & Granaten.';
const MAX_NAME = 40;

export function createPhaseEditor(opts: { initial: Phase[]; suggestHost: HTMLElement }): PhaseEditor {
  const tabs = h('div', { class: 'pill-row phase-tabs', role: 'tablist', 'aria-label': 'Phasen' });
  const counter = h('span', { class: 'phase-counter' });
  const tools = h('div', { class: 'phase-tools' });
  const editorsHost = h('div', { class: 'phase-editors' });
  const root = h('div', { class: 'phase-editor' }, tabs, h('div', { class: 'phase-bar' }, counter, tools), editorsHost);

  const makeDraft = (p: { id: string; name: string; desc: Token[]; mapState?: PhaseMapState }): PhaseDraft => {
    const editor = createMentionEditor({ initial: p.desc, placeholder: PLACEHOLDER, suggestHost: opts.suggestHost });
    editorsHost.appendChild(editor.root);
    return { id: p.id, name: p.name, editor, mapState: p.mapState };
  };

  const initial = opts.initial.length ? opts.initial : [{ id: uid(), name: DEFAULT_PHASE_NAME, desc: [], order: 0 }];
  const phases: PhaseDraft[] = initial.map(makeDraft);
  const initialStructure = JSON.stringify(phases.map((p) => [p.id, p.name]));
  let active = 0;

  const toolBtn = (ico: string, label: string, onClick: () => void, disabled = false, danger = false) =>
    h('button', {
      type: 'button',
      class: `icon-btn icon-btn--sm phase-tool${danger ? ' is-danger' : ''}`,
      'aria-label': label,
      title: label,
      disabled,
      html: icon(ico),
      onclick: onClick,
    });

  const render = () => {
    // Nur den aktiven Editor anzeigen – die anderen bleiben mit ihrem Inhalt erhalten.
    phases.forEach((p, i) => p.editor.root.classList.toggle('is-hidden', i !== active));

    tabs.innerHTML = '';
    phases.forEach((p, i) => {
      tabs.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: `pill pill--sm phase-tab${i === active ? ' is-active' : ''}`,
            role: 'tab',
            'aria-selected': String(i === active),
            onclick: () => {
              if (i === active) return renamePhase();
              active = i;
              render();
            },
          },
          h('span', { class: 'phase-num' }, String(i + 1)),
          p.name,
        ),
      );
    });
    tabs.appendChild(
      h('button', { type: 'button', class: 'pill pill--sm phase-add', 'aria-label': 'Phase hinzufügen', html: icon('plus', 'ico ico--xs'), onclick: addPhase }),
    );
    requestAnimationFrame(() => tabs.querySelector('.is-active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }));

    counter.textContent = `Phase ${active + 1} von ${phases.length}`;
    tools.innerHTML = '';
    tools.append(
      toolBtn('chevronLeft', 'Nach links verschieben', () => move(-1), active === 0),
      toolBtn('chevronRight', 'Nach rechts verschieben', () => move(1), active === phases.length - 1),
      toolBtn('edit', 'Umbenennen', renamePhase),
      toolBtn('copy', 'Duplizieren', duplicatePhase),
      toolBtn('trash', 'Löschen', removePhase, false, true),
    );
  };

  const move = (dir: -1 | 1) => {
    const to = active + dir;
    if (to < 0 || to >= phases.length) return;
    const [p] = phases.splice(active, 1);
    phases.splice(to, 0, p);
    // Reihenfolge der Editoren im DOM ist egal, sichtbar ist nur der aktive.
    active = to;
    render();
  };

  const addPhase = async () => {
    const used = new Set(phases.map((p) => p.name.toLowerCase()));
    const suggestion = PHASE_PRESETS.find((n) => !used.has(n.toLowerCase())) ?? '';
    const name = await askPhaseName({ title: 'Phase hinzufügen', initial: suggestion, confirm: 'Hinzufügen' });
    if (!name) return;
    phases.splice(active + 1, 0, makeDraft({ id: uid(), name, desc: [] }));
    active += 1;
    render();
  };

  const renamePhase = async () => {
    const p = phases[active];
    const name = await askPhaseName({ title: 'Phase umbenennen', initial: p.name, confirm: 'Speichern' });
    if (!name) return;
    p.name = name;
    render();
  };

  const duplicatePhase = () => {
    const p = phases[active];
    const copy = makeDraft({
      id: uid(),
      name: `${p.name} (Kopie)`.slice(0, MAX_NAME),
      desc: p.editor.getTokens(),
      mapState: p.mapState ? structuredClone(p.mapState) : undefined,
    });
    phases.splice(active + 1, 0, copy);
    active += 1;
    render();
    toast('Phase dupliziert');
  };

  const removePhase = async () => {
    if (phases.length <= 1) {
      toast('Eine Strategie braucht mindestens eine Phase.', { kind: 'error' });
      return;
    }
    const p = phases[active];
    const ok = await confirmDialog({
      title: `Phase „${p.name}“ löschen?`,
      message: 'Die Beschreibung dieser Phase geht verloren.',
      confirmLabel: 'Löschen',
      danger: true,
    });
    if (!ok) return;
    const i = phases.indexOf(p);
    if (i < 0) return;
    phases.splice(i, 1);
    p.editor.destroy();
    p.editor.root.remove();
    active = Math.min(i, phases.length - 1);
    render();
  };

  render();

  return {
    root,
    getPhases: () => phases.map((p) => ({ id: p.id, name: p.name, desc: p.editor.getTokens(), ...(p.mapState ? { mapState: p.mapState } : {}) })),
    isDirty: () => JSON.stringify(phases.map((p) => [p.id, p.name])) !== initialStructure || phases.some((p) => p.editor.isDirty()),
    destroy: () => phases.forEach((p) => p.editor.destroy()),
  };
}

/** Dialog für den Namen einer Phase: Vorschläge antippen oder eigenen Namen eingeben. */
function askPhaseName(opts: { title: string; initial: string; confirm: string }): Promise<string | null> {
  return new Promise((resolve) => {
    let result: string | null = null;
    const input = h('input', {
      class: 'input',
      type: 'text',
      maxLength: MAX_NAME,
      value: opts.initial,
      placeholder: 'Eigener Name',
      autocomplete: 'off',
      enterkeyhint: 'done',
    });
    const err = h('div', { class: 'field-error' });
    const presets = h('div', { class: 'pill-row pill-row--wrap' });
    const renderPresets = () => {
      presets.innerHTML = '';
      for (const n of PHASE_PRESETS) {
        presets.appendChild(
          h(
            'button',
            {
              type: 'button',
              class: `pill pill--sm${input.value.trim().toLowerCase() === n.toLowerCase() ? ' is-active' : ''}`,
              onclick: () => {
                input.value = n;
                err.textContent = '';
                renderPresets();
              },
            },
            n,
          ),
        );
      }
    };
    renderPresets();
    input.addEventListener('input', () => {
      err.textContent = '';
      renderPresets();
    });

    const footer = h('div', { class: 'btn-row' });
    const d = openDialog({
      title: opts.title,
      body: h(
        'div',
        { class: 'form' },
        h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Vorschläge'), presets),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Name der Phase'), input, err),
      ),
      footer,
      className: 'panel--form',
      onClose: () => resolve(result),
    });
    const submit = () => {
      const v = input.value.trim();
      if (!v) {
        err.textContent = 'Bitte gib einen Namen ein.';
        input.focus();
        return;
      }
      result = v.slice(0, MAX_NAME);
      d.close();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
    footer.append(
      h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      h('button', { class: 'btn btn--primary', type: 'button', onclick: submit }, opts.confirm),
    );
  });
}
