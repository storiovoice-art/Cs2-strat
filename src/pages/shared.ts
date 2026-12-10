// Gemeinsame Bausteine der Seiten.
import { mapName } from '../data/maps';
import { isEmptyDesc, tokensToHtml } from '../mentions';
import { navigate } from '../router';
import { deleteStrategy, duplicateStrategy, restoreStrategy, type Side, type Strategy } from '../store';
import { h, relTime } from '../ui/dom';
import { icon } from '../ui/icons';
import { actionSheet, toast } from '../ui/overlay';
import { openStrategyDialog } from '../ui/strategyDialog';

export interface Page {
  title: string;
  el: HTMLElement;
  /** Wird bei Datenänderungen aufgerufen. Fehlt es, wird die Seite neu aufgebaut. */
  update?: () => void;
  destroy?: () => void;
  fab?: { label: string; icon: string; onClick: () => void };
  /** Optional: Zurück-Taste innerhalb der Seite behandeln (true = erledigt). */
  onBack?: () => boolean;
}

export function sideBadge(side: Side | null) {
  if (!side) return null;
  return h('span', { class: `badge badge--${side.toLowerCase()}` }, side);
}

export function mapBadge(map: string | null) {
  const name = mapName(map);
  if (!name) return null;
  return h('span', { class: 'badge badge--map', html: icon('map', 'ico ico--xs') }, name);
}

export function strategyCard(s: Strategy, opts: { compact?: boolean } = {}) {
  const more = h('button', {
    class: 'icon-btn card-more',
    'aria-label': 'Aktionen',
    html: icon('more'),
    onclick: (e: Event) => {
      e.stopPropagation();
      strategyActions(s);
    },
  });
  // Vorschau: erste Phase mit Inhalt
  const firstDesc = s.phases.find((p) => !isEmptyDesc(p.desc))?.desc ?? [];
  const preview = isEmptyDesc(firstDesc)
    ? h('p', { class: 'card-desc is-empty' }, 'Keine Beschreibung')
    : h('div', { class: `card-desc rich${opts.compact ? ' clamp-2' : ' clamp-3'}`, html: tokensToHtml(firstDesc) });
  return h(
    'article',
    {
      class: 'card card--strategy tappable',
      tabIndex: 0,
      onclick: () => navigate(`/strategy/${s.id}`),
      onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') navigate(`/strategy/${s.id}`);
      },
    },
    h(
      'div',
      { class: 'card-top' },
      h('div', { class: 'card-title-wrap' }, h('h3', { class: 'card-title' }, s.name), h('div', { class: 'badges' }, sideBadge(s.side), mapBadge(s.map))),
      more,
    ),
    preview,
    h(
      'div',
      { class: 'card-meta' },
      h('span', { class: 'card-meta-item', html: icon('clock', 'ico ico--xs') }, relTime(s.updatedAt)),
      h('span', { class: 'card-meta-item', html: icon('list', 'ico ico--xs') }, phaseCountLabel(s.phases.length)),
    ),
  );
}

export function strategyActions(s: Strategy, opts: { onDeleted?: () => void } = {}) {
  actionSheet(s.name, [
    { label: 'Öffnen', icon: 'chevronRight', onSelect: () => navigate(`/strategy/${s.id}`) },
    { label: 'Bearbeiten', icon: 'edit', onSelect: () => openStrategyDialog(s) },
    {
      label: 'Duplizieren',
      icon: 'copy',
      onSelect: () => {
        const copy = duplicateStrategy(s.id);
        if (copy) toast(`„${copy.name}“ erstellt`, { action: 'Öffnen', onAction: () => navigate(`/strategy/${copy.id}`) });
      },
    },
    { label: 'Löschen', icon: 'trash', danger: true, onSelect: () => removeStrategyWithUndo(s, opts.onDeleted) },
  ]);
}

export function removeStrategyWithUndo(s: Strategy, after?: () => void) {
  const res = deleteStrategy(s.id);
  if (!res) return;
  after?.();
  toast('Strategie gelöscht', {
    action: 'Rückgängig',
    onAction: () => restoreStrategy(res.strategy, res.index),
  });
}

export function emptyState(opts: { icon: string; title: string; text: string; action?: { label: string; onClick: () => void } }) {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'empty-ico', html: icon(opts.icon) }),
    h('h3', null, opts.title),
    h('p', null, opts.text),
    opts.action ? h('button', { class: 'btn btn--primary', onclick: opts.action.onClick, html: icon('plus') + opts.action.label }) : null,
  );
}

export function sectionTitle(text: string, extra?: HTMLElement | null) {
  return h('div', { class: 'section-title' }, h('h2', null, text), extra ?? null);
}

export function phaseCountLabel(n: number) {
  return n === 1 ? '1 Phase' : `${n} Phasen`;
}
