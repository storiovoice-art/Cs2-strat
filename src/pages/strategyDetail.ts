// Detailansicht einer Strategie.
import { getItem, CATEGORIES } from '../data/items';
import { chipHtml, collectMentions, isEmptyDesc, tokensToHtml } from '../mentions';
import { navigate } from '../router';
import { duplicateStrategy, getStrategy } from '../store';
import { fullDate, h } from '../ui/dom';
import { icon } from '../ui/icons';
import { toast } from '../ui/overlay';
import { openStrategyDialog } from '../ui/strategyDialog';
import { emptyState, mapBadge, removeStrategyWithUndo, sideBadge, type Page } from './shared';

export function strategyDetailPage(id: string): Page {
  const el = h('div', { class: 'page page--detail' });

  const render = () => {
    el.innerHTML = '';
    const s = getStrategy(id);
    const back = h('button', { class: 'link-btn back-link', onclick: () => navigate('/strategies'), html: icon('chevronLeft', 'ico ico--xs') + 'Alle Strategien' });
    if (!s) {
      el.append(
        back,
        emptyState({ icon: 'alert', title: 'Strategie nicht gefunden', text: 'Sie wurde vielleicht gelöscht.' }),
      );
      return;
    }

    const mentions = collectMentions(s.desc);
    const people = mentions.filter((m) => m.kind !== 'item');
    const order = new Map(CATEGORIES.map((c, i) => [c.id, i]));
    const items = mentions
      .filter((m) => m.kind === 'item')
      .sort((a, b) => (order.get(getItem(a.id)?.cat ?? 'knife')! - order.get(getItem(b.id)?.cat ?? 'knife')!));

    el.append(
      back,
      h(
        'section',
        { class: 'detail-head' },
        h('div', { class: 'badges' }, sideBadge(s.side), mapBadge(s.map)),
        h('h1', { class: 'detail-title' }, s.name),
        h('div', { class: 'detail-meta' }, `Bearbeitet ${fullDate(s.updatedAt)}`),
      ),
      h(
        'section',
        { class: 'card detail-desc' },
        h('h2', { class: 'card-label' }, 'Beschreibung'),
        isEmptyDesc(s.desc)
          ? h('p', { class: 'muted' }, 'Keine Beschreibung vorhanden.')
          : h('div', { class: 'rich rich--full', html: tokensToHtml(s.desc) }),
      ),
    );

    if (people.length || items.length) {
      el.append(
        h(
          'section',
          { class: 'card detail-summary' },
          people.length
            ? h('div', null, h('h2', { class: 'card-label' }, 'Beteiligte'), h('div', { class: 'chip-cloud', html: people.map((m) => chipHtml(m, false)).join('') }))
            : null,
          items.length
            ? h('div', null, h('h2', { class: 'card-label' }, 'Waffen & Utility'), h('div', { class: 'chip-cloud', html: items.map((m) => chipHtml(m, false)).join('') }))
            : null,
        ),
      );
    }

    el.append(
      h(
        'div',
        { class: 'detail-actions' },
        h('button', { class: 'btn btn--primary btn--lg', onclick: () => openStrategyDialog(s), html: icon('edit') + 'Bearbeiten' }),
        h(
          'button',
          {
            class: 'btn btn--soft',
            onclick: () => {
              const copy = duplicateStrategy(s.id);
              if (copy) {
                toast('Kopie erstellt');
                navigate(`/strategy/${copy.id}`);
              }
            },
            html: icon('copy') + 'Duplizieren',
          },
        ),
        h(
          'button',
          {
            class: 'btn btn--soft btn--danger-soft',
            onclick: () => removeStrategyWithUndo(s, () => navigate('/strategies', { replace: true })),
            html: icon('trash') + 'Löschen',
          },
        ),
      ),
    );
  };

  render();
  return { title: 'Strategie', el, update: render };
}
