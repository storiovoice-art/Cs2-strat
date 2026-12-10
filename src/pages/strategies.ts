// Strategie verwalten: Liste mit Suche, Filter und Sortierung.
import { MAPS, mapName } from '../data/maps';
import { norm } from '../data/items';
import { tokensToPlain } from '../mentions';
import { navigate, type Route } from '../router';
import { getStrategies, type Side } from '../store';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import { choiceDialog } from '../ui/overlay';
import { openStrategyDialog } from '../ui/strategyDialog';
import { emptyState, strategyCard, type Page } from './shared';

type Sort = 'updated' | 'name' | 'created';
const SORT_LABEL: Record<Sort, string> = { updated: 'Zuletzt bearbeitet', name: 'Name (A–Z)', created: 'Neueste zuerst' };

// Filter bleiben erhalten, solange die App läuft.
const state = { q: '', side: null as Side | null, map: null as string | null, sort: 'updated' as Sort };

export function strategiesPage(route: Route): Page {
  const qSide = route.query.get('side');
  const qMap = route.query.get('map');
  if (qSide === 'T' || qSide === 'CT') state.side = qSide;
  if (route.query.has('side') && !qSide) state.side = null;
  if (qMap) state.map = qMap;

  const el = h('div', { class: 'page page--strategies' });

  const search = h('input', {
    class: 'search-input',
    type: 'search',
    placeholder: 'Strategien durchsuchen …',
    value: state.q,
    enterkeyhint: 'search',
    'aria-label': 'Suche',
  });
  const clearBtn = h('button', { class: 'icon-btn icon-btn--sm search-clear', 'aria-label': 'Suche leeren', html: icon('x') });
  const searchBox = h('div', { class: 'search' }, h('span', { class: 'search-ico', html: icon('search') }), search, clearBtn);

  const filters = h('div', { class: 'filter-row' });
  const countEl = h('div', { class: 'result-count' });
  const list = h('div', { class: 'card-list' });

  el.append(h('div', { class: 'sticky-tools' }, searchBox, filters), countEl, list);

  const renderFilters = () => {
    filters.innerHTML = '';
    const sideChip = (v: Side | null, label: string) =>
      h(
        'button',
        {
          class: `pill pill--sm${state.side === v ? ' is-active' : ''}${v ? ' pill--' + v.toLowerCase() : ''}`,
          onclick: () => {
            state.side = v;
            refresh();
          },
        },
        label,
      );
    filters.append(
      sideChip(null, 'Alle'),
      sideChip('T', 'T'),
      sideChip('CT', 'CT'),
      h('span', { class: 'filter-sep' }),
      h(
        'button',
        {
          class: `pill pill--sm pill--drop${state.map ? ' is-active' : ''}`,
          onclick: pickMap,
          html: icon('map', 'ico ico--xs') + (mapName(state.map) ?? 'Alle Maps') + icon('chevronDown', 'ico ico--xs'),
        },
      ),
      h(
        'button',
        { class: 'pill pill--sm pill--drop', onclick: pickSort, html: icon('sort', 'ico ico--xs') + SORT_LABEL[state.sort] },
      ),
    );
  };

  const pickMap = async () => {
    const choice = await choiceDialog({
      title: 'Nach Map filtern',
      choices: [{ value: '__all', label: 'Alle Maps' }, ...MAPS.map((m) => ({ value: m.id, label: m.name }))],
    });
    if (choice === null) return;
    state.map = choice === '__all' ? null : choice;
    refresh();
  };

  const pickSort = async () => {
    const choice = await choiceDialog<Sort>({
      title: 'Sortieren',
      choices: (Object.keys(SORT_LABEL) as Sort[]).map((k) => ({ value: k, label: SORT_LABEL[k], icon: state.sort === k ? 'check' : undefined })),
    });
    if (!choice) return;
    state.sort = choice;
    refresh();
  };

  const renderList = () => {
    const all = getStrategies();
    const q = norm(state.q);
    let items = all.filter((s) => {
      if (state.side && s.side !== state.side) return false;
      if (state.map && s.map !== state.map) return false;
      if (q) {
        // Suche über Name, Map und alle Phasen (Name + Beschreibung)
        const phaseText = s.phases.map((p) => p.name + ' ' + tokensToPlain(p.desc)).join(' ');
        if (!norm(s.name + ' ' + phaseText + ' ' + (mapName(s.map) ?? '')).includes(q)) return false;
      }
      return true;
    });
    items = [...items].sort((a, b) => {
      if (state.sort === 'name') return a.name.localeCompare(b.name, 'de');
      if (state.sort === 'created') return b.createdAt - a.createdAt;
      return b.updatedAt - a.updatedAt;
    });

    list.innerHTML = '';
    const filtered = !!(q || state.side || state.map);
    countEl.textContent = all.length ? `${items.length} von ${all.length} ${all.length === 1 ? 'Strategie' : 'Strategien'}` : '';

    if (!all.length) {
      list.append(
        emptyState({
          icon: 'list',
          title: 'Noch keine Strategien',
          text: 'Tippe auf „+“, um deine erste Strategie anzulegen.',
          action: { label: 'Strategie anlegen', onClick: () => openStrategyDialog() },
        }),
      );
      return;
    }
    if (!items.length) {
      list.append(
        h(
          'div',
          { class: 'empty empty--small' },
          h('p', null, 'Keine Strategie passt zu Suche oder Filter.'),
          filtered
            ? h(
                'button',
                {
                  class: 'btn btn--ghost',
                  onclick: () => {
                    state.q = '';
                    state.side = null;
                    state.map = null;
                    search.value = '';
                    refresh();
                  },
                },
                'Filter zurücksetzen',
              )
            : null,
        ),
      );
      return;
    }
    list.append(...items.map((s) => strategyCard(s)));
  };

  const refresh = () => {
    clearBtn.classList.toggle('is-visible', !!state.q);
    renderFilters();
    renderList();
  };

  search.addEventListener('input', () => {
    state.q = search.value;
    clearBtn.classList.toggle('is-visible', !!state.q);
    renderList();
  });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') search.blur();
  });
  clearBtn.addEventListener('click', () => {
    state.q = '';
    search.value = '';
    refresh();
    search.focus();
  });

  refresh();
  list.classList.add('stagger');

  return {
    title: 'Strategien',
    el,
    update: refresh,
    fab: {
      label: 'Strategie anlegen',
      icon: 'plus',
      onClick: () => openStrategyDialog(undefined, (s) => navigate(`/strategy/${s.id}`)),
    },
  };
}
