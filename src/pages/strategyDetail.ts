// Detailansicht einer Strategie.
import { getItem, CATEGORIES } from '../data/items';
import { chipHtml, collectMentions, isEmptyDesc, tokensToHtml } from '../mentions';
import { navigate } from '../router';
import { duplicateStrategy, getStrategy, type Strategy } from '../store';
import { fullDate, h } from '../ui/dom';
import { icon } from '../ui/icons';
import { toast } from '../ui/overlay';
import { openStrategyDialog } from '../ui/strategyDialog';
import { emptyState, mapBadge, removeStrategyWithUndo, sideBadge, type Page } from './shared';

/** Zuletzt angezeigte Phase je Strategie (bleibt beim Neuaufbau der Seite erhalten). */
const lastPhase = new Map<string, string>();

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

    const mentions = collectMentions(s.phases.flatMap((p) => p.desc));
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
      phaseViewer(s),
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

/** Phasen zum Durchblättern: Leiste zum Antippen, Pfeile, Wischen und „2 von 4“. */
function phaseViewer(s: Strategy) {
  const phases = s.phases;
  let index = Math.max(0, phases.findIndex((p) => p.id === lastPhase.get(s.id)));

  const tabs = h('div', { class: 'pill-row phase-tabs', role: 'tablist', 'aria-label': 'Phasen' });
  const prev = h('button', { class: 'icon-btn icon-btn--sm', 'aria-label': 'Vorherige Phase', html: icon('chevronLeft') });
  const next = h('button', { class: 'icon-btn icon-btn--sm', 'aria-label': 'Nächste Phase', html: icon('chevronRight') });
  const pos = h('span', { class: 'phase-pos' });
  const title = h('h2', { class: 'phase-title' });
  const slide = h('div', { class: 'phase-slide' });
  const dots = h('div', { class: 'phase-dots', 'aria-hidden': 'true' });

  const show = (i: number, dir = 0) => {
    index = Math.max(0, Math.min(phases.length - 1, i));
    const p = phases[index];
    lastPhase.set(s.id, p.id);
    tabs.querySelectorAll('.phase-tab').forEach((t, ti) => {
      t.classList.toggle('is-active', ti === index);
      t.setAttribute('aria-selected', String(ti === index));
    });
    tabs.querySelector('.is-active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    pos.textContent = `${index + 1} von ${phases.length}`;
    title.textContent = p.name;
    prev.disabled = index === 0;
    next.disabled = index === phases.length - 1;
    slide.innerHTML = '';
    slide.appendChild(
      isEmptyDesc(p.desc)
        ? h('p', { class: 'muted' }, 'Keine Beschreibung in dieser Phase.')
        : h('div', { class: 'rich rich--full', html: tokensToHtml(p.desc) }),
    );
    slide.classList.remove('slide-from-left', 'slide-from-right');
    if (dir) {
      void slide.offsetWidth; // Animation neu starten
      slide.classList.add(dir > 0 ? 'slide-from-right' : 'slide-from-left');
    }
    dots.querySelectorAll('span').forEach((d, di) => d.classList.toggle('is-active', di === index));
  };

  phases.forEach((p, i) => {
    tabs.appendChild(
      h(
        'button',
        { class: 'pill pill--sm phase-tab', role: 'tab', onclick: () => show(i, Math.sign(i - index)) },
        h('span', { class: 'phase-num' }, String(i + 1)),
        p.name,
      ),
    );
    dots.appendChild(h('span'));
  });
  prev.addEventListener('click', () => show(index - 1, -1));
  next.addEventListener('click', () => show(index + 1, 1));

  // Wischen nach links/rechts
  let sx = 0;
  let sy = 0;
  slide.addEventListener('touchstart', (e) => {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  slide.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx;
    const dy = Math.abs(e.changedTouches[0].clientY - sy);
    if (Math.abs(dx) < 50 || dy > Math.abs(dx) * 0.7) return;
    if (dx < 0 && index < phases.length - 1) show(index + 1, 1);
    else if (dx > 0 && index > 0) show(index - 1, -1);
  }, { passive: true });

  const section = h(
    'section',
    { class: 'card phase-viewer' },
    phases.length > 1 ? tabs : null,
    h('div', { class: 'phase-nav' }, prev, h('div', { class: 'phase-nav-text' }, title, pos), next),
    slide,
    phases.length > 1 ? dots : null,
  );
  show(index);
  return section;
}
