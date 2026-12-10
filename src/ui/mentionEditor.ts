// Texteditor mit Erwähnungen: "@" für Personen/Rollen, "/" für Waffen und Items.
// Erwähnungen werden als nicht editierbare Chips eingefügt und als Ganzes gelöscht.
import { CATEGORIES, searchItems, norm, type ItemCategory, type Item } from '../data/items';
import { itemIcon } from '../data/icons';
import { chipHtml, personOptions, type MentionRef, type PersonOption } from '../mentions';
import type { Token } from '../store';
import { esc, frag, h } from './dom';
import { icon } from './icons';

type Trigger = '@' | '/';

interface ActiveTrigger {
  trigger: Trigger;
  node: Text;
  start: number;
  end: number;
  query: string;
}

export interface MentionEditor {
  root: HTMLElement;
  getTokens(): Token[];
  isDirty(): boolean;
  focus(): void;
  destroy(): void;
}

const TRIGGER_RE = /(^|[\s (])([@/])([^\s @/]{0,30})$/;

export function createMentionEditor(opts: {
  initial: Token[];
  placeholder: string;
  /** Bereich, in dem die Auswahlliste erscheint (z. B. Dialog-Fußzeile über der Tastatur). */
  suggestHost: HTMLElement;
}): MentionEditor {
  const editable = h('div', {
    class: 'editor',
    contenteditable: 'true',
    role: 'textbox',
    'aria-multiline': 'true',
    spellcheck: 'true',
    autocapitalize: 'sentences',
    'data-placeholder': opts.placeholder,
  });
  editable.innerHTML = tokensToEditorHtml(opts.initial);

  const btnAt = h('button', { class: 'tool-btn', type: 'button' }, h('span', { class: 'tool-key' }, '@'), 'Person');
  const btnSlash = h('button', { class: 'tool-btn', type: 'button' }, h('span', { class: 'tool-key' }, '/'), 'Waffe / Item');
  const toolbar = h('div', { class: 'editor-tools' }, btnAt, btnSlash);
  const root = h('div', { class: 'editor-wrap' }, toolbar, editable);

  const panel = h('div', { class: 'suggest', role: 'listbox' });
  opts.suggestHost.prepend(panel);

  let active: ActiveTrigger | null = null;
  let category: ItemCategory | 'all' = 'all';
  let composing = false;
  let firstOption: MentionRef | null = null;
  const initialJson = JSON.stringify(serialize(editable));

  // --- Hilfsfunktionen -----------------------------------------------------

  const updateEmpty = () => {
    const empty = !editable.textContent?.trim() && !editable.querySelector('.chip');
    editable.classList.toggle('is-empty', empty);
  };

  const closePanel = () => {
    active = null;
    firstOption = null;
    opts.suggestHost.classList.remove('is-suggesting');
    panel.classList.remove('is-open');
  };

  const detect = () => {
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return closePanel();
    const node = sel.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE || !editable.contains(node)) return closePanel();
    const text = (node as Text).data.slice(0, sel.anchorOffset);
    const m = TRIGGER_RE.exec(text);
    if (!m) return closePanel();
    if (m.index === 0 && !m[1]) {
      // Trigger am Anfang des Textknotens: davor darf kein Wortzeichen stehen.
      const prev = node.previousSibling;
      if (prev && prev.nodeType === Node.TEXT_NODE && /\S$/.test((prev as Text).data)) return closePanel();
    }
    const trigger = m[2] as Trigger;
    if (!active || active.trigger !== trigger) category = 'all';
    active = {
      trigger,
      node: node as Text,
      start: m.index + m[1].length,
      end: sel.anchorOffset,
      query: m[3],
    };
    renderPanel();
  };

  const placeCaret = (node: Node, offset: number) => {
    const sel = document.getSelection();
    if (!sel) return;
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  };

  /** Beendet eine laufende Tastatur-Komposition (Android), damit DOM-Änderungen nicht überschrieben werden. */
  const flushComposition = async () => {
    if (!composing) return;
    editable.blur();
    editable.focus({ preventScroll: true });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  };

  const insertMention = async (ref: MentionRef) => {
    const cur = active;
    if (!cur) return;
    await flushComposition();
    let { node, start, end } = cur;
    // Nach dem Beenden der Komposition Position erneut prüfen.
    if (!node.isConnected || node.data[start] !== cur.trigger) {
      detect();
      if (!active) return;
      ({ node, start, end } = active);
    }
    end = Math.min(Math.max(end, start + 1 + cur.query.length), node.length);
    // Bis zum Wortende löschen, falls der Cursor mitten im Suchbegriff stand.
    while (end < node.length && !/[\s ]/.test(node.data[end])) end++;

    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    range.deleteContents();
    const chip = frag(chipHtml(ref, true)).firstChild!;
    const after = node.splitText(start);
    const space = document.createTextNode(' ');
    after.parentNode!.insertBefore(chip, after);
    if (after.data.startsWith(' ') || after.data.startsWith(' ')) {
      after.parentNode!.removeChild(space);
      placeCaret(after, 1);
    } else {
      after.parentNode!.insertBefore(space, after);
      placeCaret(space, 1);
    }
    if (!after.data) after.remove();
    if (!node.data) node.remove();
    closePanel();
    updateEmpty();
    editable.focus({ preventScroll: true });
  };

  const insertTrigger = async (t: Trigger) => {
    editable.focus({ preventScroll: true });
    await flushComposition();
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !editable.contains(sel.anchorNode)) {
      placeCaret(editable, editable.childNodes.length);
    }
    // Leerzeichen davor, falls direkt an ein Wort angehängt würde.
    let needsSpace = false;
    const s = document.getSelection()!;
    const n = s.anchorNode;
    if (n && n.nodeType === Node.TEXT_NODE && s.anchorOffset > 0) {
      needsSpace = !/[\s ]/.test((n as Text).data[s.anchorOffset - 1]);
    } else if (n === editable && s.anchorOffset > 0) {
      const prev = editable.childNodes[s.anchorOffset - 1];
      needsSpace = !!prev && (prev as HTMLElement).nodeName !== 'BR';
    }
    document.execCommand('insertText', false, (needsSpace ? ' ' : '') + t);
    updateEmpty();
    detect();
  };

  // --- Auswahlliste ------------------------------------------------------

  const renderPanel = () => {
    if (!active) return;
    const { trigger, query } = active;
    panel.innerHTML = '';
    firstOption = null;
    const head = h(
      'div',
      { class: 'suggest-head' },
      h('span', { class: 'suggest-title' }, trigger === '@' ? 'Person oder Rolle erwähnen' : 'Waffe oder Item einfügen'),
      query ? h('span', { class: 'suggest-query' }, `„${query}“`) : null,
      h('button', { class: 'icon-btn icon-btn--sm', type: 'button', 'aria-label': 'Liste schließen', html: icon('x'), onclick: closePanel }),
    );
    panel.appendChild(head);
    if (trigger === '@') renderPeople(query);
    else renderItems(query);
    opts.suggestHost.classList.add('is-suggesting');
    panel.classList.add('is-open');
  };

  const renderPeople = (query: string) => {
    const q = norm(query);
    const all = personOptions();
    const list = all.filter((p) => !q || norm(p.label).includes(q) || norm(p.hint).includes(q));
    const body = h('div', { class: 'suggest-list' });
    if (!list.length) body.appendChild(h('div', { class: 'suggest-empty' }, 'Keine Treffer'));
    let group = '';
    for (const p of list) {
      if (p.group !== group) {
        group = p.group;
        body.appendChild(h('div', { class: 'suggest-group' }, group));
      }
      body.appendChild(personRow(p));
    }
    if (!all.some((p) => p.group === 'Team') && !q) {
      body.appendChild(h('div', { class: 'suggest-hint' }, 'Tipp: Unter „Team“ eingetragene Mitglieder erscheinen hier ebenfalls.'));
    }
    firstOption = list[0] ?? null;
    panel.appendChild(body);
  };

  const personRow = (p: PersonOption) =>
    h(
      'button',
      { class: 'sg-row', type: 'button', role: 'option', onclick: () => void insertMention(p) },
      h('span', { class: `sg-avatar sg-avatar--${p.kind}` }, p.kind === 'member' ? initials(p.label) : '@'),
      h('span', { class: 'sg-text' }, h('strong', null, p.label), h('small', null, p.hint)),
    );

  const renderItems = (query: string) => {
    const results = searchItems(query);
    const counts = new Map<string, number>();
    for (const it of results) counts.set(it.cat, (counts.get(it.cat) ?? 0) + 1);
    if (category !== 'all' && !counts.get(category)) category = 'all';

    const tabs = h('div', { class: 'cat-tabs' });
    const mkTab = (id: ItemCategory | 'all', label: string) =>
      h(
        'button',
        {
          class: `cat-tab${category === id ? ' is-active' : ''}`,
          type: 'button',
          onclick: () => {
            category = id;
            renderPanel();
          },
        },
        label,
      );
    tabs.appendChild(mkTab('all', 'Alle'));
    for (const c of CATEGORIES) if (counts.get(c.id)) tabs.appendChild(mkTab(c.id, c.label));
    panel.appendChild(tabs);

    const body = h('div', { class: 'suggest-list' });
    const shown = results.filter((i) => category === 'all' || i.cat === category);
    if (!shown.length) body.appendChild(h('div', { class: 'suggest-empty' }, 'Keine Treffer'));
    for (const c of CATEGORIES) {
      const items = shown.filter((i) => i.cat === c.id);
      if (!items.length) continue;
      if (category === 'all') body.appendChild(h('div', { class: 'suggest-group' }, c.label));
      const grid = h('div', { class: 'sg-grid' });
      for (const it of items) grid.appendChild(itemTile(it));
      body.appendChild(grid);
    }
    const first = shown[0];
    firstOption = first ? { kind: 'item', id: first.id, label: first.name } : null;
    panel.appendChild(body);
    // Aktiven Tab sichtbar halten
    tabs.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const itemTile = (it: Item) =>
    h(
      'button',
      {
        class: `sg-item sg-item--${it.cat}`,
        type: 'button',
        role: 'option',
        onclick: () => void insertMention({ kind: 'item', id: it.id, label: it.name }),
      },
      h('span', { class: 'sg-ico', html: itemIcon(it.id) }),
      h('span', { class: 'sg-name' }, it.name),
    );

  // Fokus im Editor halten, wenn in der Liste getippt wird (Tastatur bleibt offen).
  const keepFocus = (e: Event) => e.preventDefault();
  panel.addEventListener('mousedown', keepFocus);
  toolbar.addEventListener('mousedown', keepFocus);
  btnAt.addEventListener('click', () => void insertTrigger('@'));
  btnSlash.addEventListener('click', () => void insertTrigger('/'));

  // --- Editor-Ereignisse -------------------------------------------------

  editable.addEventListener('compositionstart', () => (composing = true));
  editable.addEventListener('compositionend', () => {
    composing = false;
    detect();
  });

  editable.addEventListener('beforeinput', (e: InputEvent) => {
    const type = e.inputType;
    if (type === 'insertParagraph' || type === 'insertLineBreak') {
      if (active && firstOption) {
        e.preventDefault();
        void insertMention(firstOption);
        return;
      }
      if (type === 'insertParagraph') {
        e.preventDefault();
        document.execCommand('insertLineBreak');
      }
      return;
    }
    if (type === 'deleteContentBackward' || type === 'deleteContentForward' || type === 'deleteWordBackward') {
      const sel = document.getSelection();
      if (!sel || !sel.isCollapsed || !sel.anchorNode) return;
      const chip = adjacentChip(editable, sel.anchorNode, sel.anchorOffset, type !== 'deleteContentForward');
      if (chip) {
        e.preventDefault();
        const parent = chip.parentNode!;
        const idx = Array.prototype.indexOf.call(parent.childNodes, chip);
        chip.remove();
        placeCaret(parent, Math.min(idx, parent.childNodes.length));
        updateEmpty();
        detect();
      }
    }
  });

  editable.addEventListener('input', () => {
    // Beschädigte Chips (sollte nicht vorkommen) vollständig entfernen.
    editable.querySelectorAll<HTMLElement>('.chip').forEach((c) => {
      if (!c.dataset.id || !c.textContent?.includes(c.dataset.label ?? '')) c.remove();
    });
    updateEmpty();
    if (!composing) detect();
    else detectSoon();
  });

  let detectTimer = 0;
  const detectSoon = () => {
    clearTimeout(detectTimer);
    detectTimer = window.setTimeout(detect, 30);
  };

  editable.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) {
      e.preventDefault();
      e.stopPropagation();
      closePanel();
    }
  });

  editable.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    document.execCommand('insertText', false, text);
  });

  // Klick auf einen Chip setzt den Cursor dahinter (Chip wird nicht bearbeitet).
  editable.addEventListener('click', (e) => {
    const chip = (e.target as HTMLElement).closest('.chip');
    if (chip && chip.parentNode) {
      const parent = chip.parentNode;
      const idx = Array.prototype.indexOf.call(parent.childNodes, chip);
      placeCaret(parent, idx + 1);
    }
  });

  const onSelChange = () => {
    if (document.activeElement === editable) detectSoon();
  };
  document.addEventListener('selectionchange', onSelChange);

  editable.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== editable) closePanel();
    }, 150);
  });

  updateEmpty();

  return {
    root,
    getTokens: () => serialize(editable),
    isDirty: () => JSON.stringify(serialize(editable)) !== initialJson,
    focus: () => {
      editable.focus();
      placeCaret(editable, editable.childNodes.length);
    },
    destroy: () => {
      document.removeEventListener('selectionchange', onSelChange);
      panel.remove();
    },
  };
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

function isChip(n: Node | null | undefined): n is HTMLElement {
  return !!n && n.nodeType === Node.ELEMENT_NODE && (n as HTMLElement).classList.contains('chip');
}

/** Findet einen Chip direkt vor (backward) bzw. hinter dem Cursor. */
function adjacentChip(root: HTMLElement, node: Node, offset: number, backward: boolean): HTMLElement | null {
  const inside = (node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement)?.closest('.chip');
  if (inside && root.contains(inside)) return inside as HTMLElement;
  let sib: Node | null = null;
  if (node.nodeType === Node.TEXT_NODE) {
    const t = node as Text;
    if (backward && offset > 0) return null;
    if (!backward && offset < t.length) return null;
    sib = backward ? t.previousSibling : t.nextSibling;
  } else {
    sib = backward ? node.childNodes[offset - 1] ?? null : node.childNodes[offset] ?? null;
  }
  // Leere Textknoten überspringen
  while (sib && sib.nodeType === Node.TEXT_NODE && !(sib as Text).data.length) {
    sib = backward ? sib.previousSibling : sib.nextSibling;
  }
  return isChip(sib) ? sib : null;
}

// ---------------------------------------------------------------------------
// Umwandlung Editor <-> Tokens
// ---------------------------------------------------------------------------

export function tokensToEditorHtml(tokens: Token[]): string {
  return tokens
    .map((t) => (t.t === 'text' ? esc(t.v).replace(/\n/g, '<br>') : chipHtml(t, true)))
    .join('');
}

const BLOCK = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE']);

export function serialize(root: HTMLElement): Token[] {
  const out: Token[] = [];
  const pushText = (s: string) => {
    if (!s) return;
    const last = out[out.length - 1];
    if (last && last.t === 'text') last.v += s;
    else out.push({ t: 'text', v: s });
  };
  const endsWithNewline = () => {
    const last = out[out.length - 1];
    return !last || (last.t === 'text' && last.v.endsWith('\n'));
  };
  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        pushText((child as Text).data.replace(/​/g, '').replace(/ /g, ' '));
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (el.classList.contains('chip')) {
          const kind = el.dataset.kind;
          if (el.dataset.id && (kind === 'role' || kind === 'member' || kind === 'item')) {
            out.push({ t: 'mention', kind, id: el.dataset.id, label: el.dataset.label ?? el.dataset.id });
          }
        } else if (el.nodeName === 'BR') {
          pushText('\n');
        } else if (BLOCK.has(el.nodeName)) {
          if (!endsWithNewline()) pushText('\n');
          walk(el);
        } else {
          walk(el);
        }
      }
    });
  };
  walk(root);
  // Anfang/Ende säubern
  const first = out[0];
  if (first && first.t === 'text') {
    first.v = first.v.replace(/^\n+/, '');
    if (!first.v) out.shift();
  }
  const last = out[out.length - 1];
  if (last && last.t === 'text') {
    last.v = last.v.replace(/\s+$/, '');
    if (!last.v) out.pop();
  }
  return out;
}
